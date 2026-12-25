// Nachgebaute GitHub-Schnittstelle (nur, was core/githubStore.js braucht): Dateien im Speicher, Schlüssel und Fehler einstellbar.
// Für Unit-Tests als fetch, für Oberflächentests über page.route.
export function createGithubFake({ repo = 'max/ablage', token = 'github_pat_11AAAAAAAAAAAAAAAAAAAA', isPrivate = true } = {}) {
  const fake = { repo, token, isPrivate, readOnly: false, files: {}, log: [], conflicts: 0, commits: [], now: null };
  let version = 0;
  const shas = {};
  // commits: { path, sha, message, date, text } – now: Zeitpunkt der nächsten Commits (sonst jetzt)
  fake.put = (path, text, message = 'von Hand') => {
    fake.files[path] = text;
    shas[path] = `sha${++version}`;
    fake.commits.unshift({ path, sha: String(version).padStart(40, 'a'), message, date: (fake.now ? new Date(fake.now) : new Date()).toISOString(), text });
  };
  // → { status, body }
  fake.handle = ({ url, method, headers, body }) => {
    const get = (name) => Object.entries(headers).find(([key]) => key.toLowerCase() === name)?.[1] || '';
    const { pathname, searchParams } = new URL(url);
    const path = decodeURIComponent(pathname);
    fake.log.push(`${method} ${path.replace(`/repos/${repo}`, '')}`);
    if (get('authorization') !== `Bearer ${fake.token}`) return { status: 401, body: '{"message":"Bad credentials"}' };
    if (!path.startsWith(`/repos/${repo}`)) return { status: 404, body: '{"message":"Not Found"}' };
    const file = path.slice(`/repos/${repo}/contents/`.length);
    if (path === `/repos/${repo}`) return { status: 200, body: JSON.stringify({ full_name: repo, private: fake.isPrivate }) };
    if (path === `/repos/${repo}/commits`) {
      const list = fake.commits.filter(c => c.path === searchParams.get('path')).slice(0, Number(searchParams.get('per_page')));
      return { status: 200, body: JSON.stringify(list.map(({ sha, message, date }) => ({ sha, commit: { message, committer: { date } } }))) };
    }
    if (method === 'GET' && searchParams.get('ref')) {
      const commit = fake.commits.find(c => c.path === file && c.sha === searchParams.get('ref'));
      return commit ? { status: 200, body: commit.text } : { status: 404, body: '{"message":"Not Found"}' };
    }
    if (method === 'GET') {
      if (!(file in fake.files)) return { status: 404, body: '{"message":"Not Found"}' };
      return { status: 200, body: get('accept').includes('raw') ? fake.files[file] : JSON.stringify({ sha: shas[file] }) };
    }
    if (fake.readOnly) return { status: 403, body: '{"message":"Resource not accessible by personal access token"}' };
    const data = JSON.parse(body);
    if (fake.conflicts > 0) {
      fake.conflicts--;
      return { status: 409, body: '{"message":"conflict"}' };
    }
    if ((shas[file] || undefined) !== data.sha) return { status: file in fake.files ? 409 : 422, body: '{"message":"sha"}' };
    if (method === 'DELETE') {
      delete fake.files[file];
      delete shas[file];
    } else fake.put(file, Buffer.from(data.content, 'base64').toString('utf8'), data.message);
    return { status: 200, body: '{}' };
  };
  fake.fetch = async (url, { method, headers, body }) => {
    const res = fake.handle({ url, method, headers, body });
    return new Response(res.body, { status: res.status });
  };
  return fake;
}
