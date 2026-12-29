// Nachgebautes GitHub (tests/githubFake.js) in der App verwenden und verbinden
// fetch statt page.route: abgelehnte Antworten (404 „Datei fehlt“) schrieben sonst Fehler in die Konsole
export async function useGithubFake(page, fake) {
  await page.exposeFunction('githubFake', fake.handle);
  const install = () => {
    const original = window.fetch;
    window.fetch = async (url, options = {}) => {
      if (String(url).startsWith('https://outlook.live.com/')) throw new TypeError('Failed to fetch'); // direkt laden: gesperrt wie in echt (nach dem Trennen)
      if (!String(url).startsWith('https://api.github.com/')) return original(url, options);
      const res = await window.githubFake({ url, method: options.method, headers: options.headers, body: options.body });
      return new Response(res.body, { status: res.status });
    };
  };
  await page.addInitScript(install);
  await page.evaluate(install);
}

// Seite Einstellungen → Verbindungen → GitHub ist offen
export async function connectGithub(page, { repo, token }) {
  await page.fill('#inputGithubRepo', repo);
  await page.fill('#inputGithubToken', token);
  await page.click('#btnGithubConnect');
}
