import { ic } from '../core/icons.js';
import { signIn } from '../features/private-workspace.js';

const sample = [
  ['Plan', 'Map the next release', 'Set up a morning routine'],
  ['In progress', 'Design a personal dashboard', 'Review the weekly plan'],
  ['Done', 'Set up my workspace', 'Write the project brief'],
];

export function showLanding(message = '') {
  document.title = 'Life OS Studio — Your personal workspace';
  const app = document.getElementById('app');
  app.innerHTML = `<div class="studio-landing">
    <header class="studio-nav"><a href="/" class="studio-wordmark"><span class="studio-mark">${ic('layers', 18)}</span>Life OS <span class="studio-wordmark-sub">Studio</span></a>
      <a class="studio-preview-link" href="#workspace-preview">Workspace preview</a>
      <button class="studio-button studio-button-outline" type="button" data-studio-login>Log in</button>
    </header>
    <main>
      <section class="studio-hero">
        <span class="studio-kicker"><i></i> Your personal workspace</span>
        <h1>Make room<br>for what matters.</h1>
        <p>A calm place to organize projects, keep track of tasks, and pick up where you left off on any device.</p>
        <button class="studio-button" type="button" data-studio-login>Log in to Studio ${ic('arrow-right', 16)}</button>
        <p class="studio-connection" role="status"></p>
      </section>
      <section class="studio-preview" id="workspace-preview" aria-label="Illustration of the project workspace">
        <div class="studio-windowbar"><i></i><i></i><i></i><span>Life OS Studio</span></div>
        <div class="studio-mock">
          <div class="studio-mock-side"><b>Life OS</b><span>${ic('house', 14)} Home</span><span class="studio-selected">${ic('folder-kanban', 14)} Projects</span><span>${ic('list-checks', 14)} Tasks</span></div>
          <div class="studio-mock-main"><div class="studio-mock-head"><small>PROJECTS / WORKSPACE</small><h2>Make a plan</h2><p>See what’s next and what you’ve finished.</p></div>
            <div class="studio-columns">${sample.map(([name, ...cards], i) => `<div class="studio-column"><b><i class="studio-dot d${i}"></i>${name}</b>${cards.map((card, j) => `<div class="studio-task-preview"><small>ST-${i * 2 + j + 1}</small><p>${card}</p><span>${i === 2 ? 'Completed' : 'Personal'}</span></div>`).join('')}</div>`).join('')}</div>
          </div>
        </div>
      </section>
      <div class="studio-preview-note">Illustrative workspace · No personal data shown</div>
    </main>
    <footer class="studio-footer"><span>Life OS Studio</span><span>Your projects, tied to your account.</span></footer>
  </div>`;
  app.querySelector('.studio-connection').textContent = message;
  for (const button of app.querySelectorAll('[data-studio-login]')) button.addEventListener('click', signIn);
  if (location.hash === '#login') signIn();
}
