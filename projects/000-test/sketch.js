(() => {
  "use strict";
  if (typeof window.p5 !== "function") {
    document.getElementById("error").hidden = false;
    return;
  }

  const host = document.getElementById("sketch");
  const pause = document.getElementById("pause");
  const reset = document.getElementById("reset");
  const changeColour = document.getElementById("colour");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const palette = [[252, 99, 58], [133, 175, 255], [188, 228, 130], [235, 174, 220]];
  let running = !reducedMotion.matches;
  let colour = 0;
  let time = 0;
  let pointer = { x: 0.5, y: 0.5 };
  let instance;

  const sketch = (p) => {
    p.setup = () => {
      p.createCanvas(host.clientWidth, host.clientHeight);
      p.pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
      p.frameRate(30);
      p.describe("A floating ring made of coloured threads. Move over it to bend its shape, click to change its colour, or use the Pause, Colour, and Reset buttons.");
      if (!running) p.noLoop();
    };

    p.draw = () => {
      p.background(17, 19, 21);
      if (running) time += Math.min(p.deltaTime || 33, 80) * 0.00035;
      const radius = Math.min(p.width * 0.31, p.height * 0.32, 235);
      const bend = (pointer.x - 0.5) * 0.75;
      const lift = (pointer.y - 0.5) * 0.55;
      const [r, g, b] = palette[colour];
      p.push();
      p.translate(p.width / 2, p.height / 2 - 5);
      p.noFill();
      p.strokeWeight(1.05);
      for (let i = 0; i < 64; i++) {
        const phase = i / 64 * p.TWO_PI;
        p.stroke(r, g, b, 72 + 65 * (1 + Math.sin(phase)) / 2);
        p.beginShape();
        for (let j = 0; j <= 110; j++) {
          const angle = j / 110 * p.TWO_PI;
          const ripple = 1 + 0.095 * Math.sin(3 * angle + phase + time);
          const x = radius * ripple * Math.cos(angle) * (0.73 + 0.19 * Math.cos(phase + time * 0.3));
          const y = radius * ripple * Math.sin(angle) * (0.86 + 0.12 * Math.sin(phase));
          const depth = radius * 0.34 * Math.sin(phase + angle + time * 0.5);
          p.vertex(x + depth * (0.65 + bend), y + depth * lift);
        }
        p.endShape();
      }
      p.pop();
    };

    p.mouseMoved = () => {
      pointer = { x: p.constrain(p.mouseX / p.width, 0, 1), y: p.constrain(p.mouseY / p.height, 0, 1) };
      if (!running) p.redraw();
    };
    p.mouseClicked = (event) => {
      if (event.target.tagName !== "CANVAS") return;
      colour = (colour + 1) % palette.length;
      if (!running) p.redraw();
    };
  };

  instance = new window.p5(sketch, host);

  function syncPause() {
    pause.textContent = running ? "Pause" : "Play";
  }
  syncPause();
  pause.addEventListener("click", () => {
    running = !running;
    if (running) instance.loop();
    else instance.noLoop();
    syncPause();
  });
  changeColour.addEventListener("click", () => {
    colour = (colour + 1) % palette.length;
    if (!running) instance.redraw();
  });
  reset.addEventListener("click", () => {
    time = 0;
    colour = 0;
    pointer = { x: 0.5, y: 0.5 };
    if (!running) instance.redraw();
  });

  const observer = new ResizeObserver(() => {
    if (instance.canvas) instance.resizeCanvas(host.clientWidth, host.clientHeight);
  });
  observer.observe(host);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || !running) instance.noLoop();
    else instance.loop();
  });
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) instance.noLoop();
    else {
      observer.disconnect();
      instance.remove();
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && running) instance.loop();
  });
})();
