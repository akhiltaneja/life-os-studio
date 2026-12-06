import { ic } from '../core/icons.js';
import { signIn } from '../features/private-workspace.js';

export function showLanding(message = '') {
  document.title = 'Life OS Studio — Your personal workspace';
  const app = document.getElementById('app');
  app.innerHTML = `<div class="studio-landing">
    <header class="studio-nav">
      <a href="/" class="studio-wordmark">Life OS Studio</a>
      <a href="/" class="studio-mark" aria-label="Life OS Studio home">${ic('layers', 19)}</a>
      <div class="studio-nav-actions">
        <a class="studio-preview-link" href="#workspace-preview">Workspace preview</a>
        <button class="studio-button studio-button-outline" type="button" data-studio-login>Log in</button>
      </div>
    </header>
    <main>
      <section class="studio-hero">
        <h1>A calmer workspace<br>for work and life.</h1>
        <p>Organize your projects and tasks, all in one place.</p>
        <div class="studio-action">${message ? '<button class="studio-button" type="button" data-studio-retry>Try again</button>' : `<button class="studio-button" type="button" data-studio-login>Log in to Studio ${ic('arrow-right', 16)}</button>`}</div>
        <p class="studio-connection" role="status"></p>
      </section>
      <figure class="studio-preview" id="workspace-preview">
        <img src="/studio-workspace-preview.webp" width="1536" height="1024" fetchpriority="high" alt="Illustrative Life OS Studio project board with fictional weekend tasks arranged in To do, In progress, and Done columns.">
        <figcaption>Fictional workspace preview. No personal data shown.</figcaption>
      </figure>
    </main>
    <footer class="studio-footer"><span>Life OS Studio</span><span>Your projects, tied to your account.</span></footer>
  </div>`;
  app.querySelector('.studio-connection').textContent = message;
  for (const button of app.querySelectorAll('[data-studio-login]')) button.addEventListener('click', signIn);
  app.querySelector('[data-studio-retry]')?.addEventListener('click', () => location.reload());
  if (!message && location.hash === '#login') signIn();
}
