(() => {
  "use strict";

  // Add each new numbered project here. Each folder owns its own canvas and audio.
  const projects = [
    {
      id: "000",
      title: "Test",
      medium: "p5.js",
      path: "projects/000-test/index.html",
      description: "A first signal. Move to bend it. Click to change its colour."
    },
    {
      id: "001",
      title: "Sound test",
      medium: "RNBO",
      path: "projects/001-sound-test/index.html",
      description: "A first sound. A Max patch, running in your browser."
    }
  ];

  const menu = document.getElementById("project-menu");
  const stage = document.getElementById("project-stage");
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

  function selectProject() {
    const id = window.location.hash.slice(1);
    const project = projects.find((entry) => entry.id === id) || projects[0];
    if (id !== project.id) window.history.replaceState(null, "", `#${project.id}`);
    if (activeId === project.id) return;
    activeId = project.id;
    document.title = `Creative Playground — ${project.id} ${project.title}`;
    document.getElementById("project-number").textContent = project.id;
    document.getElementById("project-title").textContent = project.title;
    document.getElementById("project-medium").textContent = project.medium;
    document.getElementById("project-description").textContent = project.description;
    stage.title = `${project.id} — ${project.title}`;
    if (stage.getAttribute("src") !== project.path) stage.src = project.path;
    for (const link of menu.querySelectorAll("a")) {
      if (link.dataset.project === project.id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  }

  window.addEventListener("hashchange", selectProject);
  selectProject();
})();
