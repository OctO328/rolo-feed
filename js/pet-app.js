
(function () {
  const agent = new PetAgent();
  const view = new PetRenderer(document.getElementById("pet"));
  const btnFeed = document.getElementById("btn-feed");
  const btnPower = document.getElementById("btn-power");

  agent.on((s) => {
    view.setState(s);
    btnFeed.disabled = !s.canFeed;
    btnPower.classList.toggle("on", !!s.power);
  });

  view.load().then(() => view.start());

  btnPower.addEventListener("click", () => agent.powerToggle());
  btnFeed.addEventListener("click", () => agent.feed());

  // first visit: auto boot once so user sees loading → idle
  setTimeout(() => {
    if (!agent.power) agent.boot();
  }, 400);
})();
