(async function () {
  const links = document.querySelectorAll('a[href="member.html"]');
  if (!links.length) return;

  function setLabel(text) {
    links.forEach((el) => {
      el.textContent = text;
    });
  }

  try {
    const cfgRes = await fetch('/api/config');
    if (!cfgRes.ok) {
      setLabel('會員登入');
      return;
    }
    const cfg = await cfgRes.json();
    const baseUrl = (cfg.authBaseUrl || '').replace(/\/+$/, '');
    if (!baseUrl) {
      setLabel('會員登入');
      return;
    }

    const sessionRes = await fetch(`${baseUrl}/get-session`, {
      credentials: 'include',
    });
    if (!sessionRes.ok) {
      setLabel('會員登入');
      return;
    }

    const data = await sessionRes.json();
    const user = data && (data.user || (data.session && data.session.user));
    if (user) {
      const nickname = user.name || (user.email ? user.email.split('@')[0] : '會員');
      setLabel(`👤 ${nickname}`);
    } else {
      setLabel('會員登入');
    }
  } catch {
    setLabel('會員登入');
  }
})();
