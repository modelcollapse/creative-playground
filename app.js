(() => {
  "use strict";

  // Add each new numbered project here. Each folder owns its own canvas and audio.
  const projects = [
    {
      id: "000",
      title: "Test",
      path: "projects/000-test/index.html"
    },
    {
      id: "001",
      title: "Sound test",
      path: "projects/001-sound-test/index.html"
    },
    {
      id: "002",
      title: "Sound + lines",
      path: "projects/002-sound-lines/index.html"
    },
    {
      id: "003",
      title: "Relationships",
      path: "projects/003-relationships/index.html"
    },
    {
      id: "004",
      title: "Resonance",
      path: "projects/004-resonance/index.html"
    }
  ];

  const menu = document.getElementById("project-menu");
  const stage = document.getElementById("project-stage");
  const stageWrap = document.querySelector(".stage-wrap");
  let activeId = null;

  for (const project of projects) {
    const link = document.createElement("a");
    link.className = "project-link";
    link.href = `#${project.id}`;
    link.dataset.project = project.id;
    const number = document.createElement("span");
    number.className = "project-link-number";
    number.textContent = project.id;
    const title = document.createElement("span");
    title.textContent = project.title;
    link.append(number, title);
    menu.append(link);
  }

  function revealCurrentProject() {
    if (getComputedStyle(menu).overflowX !== "auto") return;
    const link = menu.querySelector('[aria-current="page"]');
    if (!link) return;
    const bounds = menu.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.left < bounds.left) menu.scrollLeft -= bounds.left - item.left;
    else if (item.right > bounds.right) menu.scrollLeft += item.right - bounds.right;
  }

  function selectProject() {
    const id = window.location.hash.slice(1);
    const project = projects.find((entry) => entry.id === id) || projects[0];
    if (id !== project.id) window.history.replaceState(null, "", `#${project.id}`);
    if (activeId === project.id) return;
    activeId = project.id;
    document.body.dataset.project = project.id;
    stageWrap.style.height = "";
    document.title = `Creative Playground — ${project.id} ${project.title}`;
    document.getElementById("project-number").textContent = project.id;
    document.getElementById("project-title").textContent = project.title;
    stage.title = `${project.id} — ${project.title}`;
    if (stage.getAttribute("src") !== project.path) stage.src = project.path;
    for (const link of menu.querySelectorAll("a")) {
      if (link.dataset.project === project.id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    revealCurrentProject();
  }

  window.addEventListener("message", (event) => {
    if (!["003", "004"].includes(activeId) || event.source !== stage.contentWindow || event.origin !== window.location.origin) return;
    const message = event.data;
    if (message?.type !== "playground:height" || !Number.isFinite(message.height)) return;
    const height = Math.max(360, Math.min(3000, Math.ceil(message.height)));
    if (Math.abs(stageWrap.getBoundingClientRect().height - height) > 1) stageWrap.style.height = `${height}px`;
  });

  window.addEventListener("resize", revealCurrentProject);
  window.addEventListener("hashchange", selectProject);
  selectProject();
})();
