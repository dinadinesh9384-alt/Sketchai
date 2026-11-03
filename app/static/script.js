const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const clearBtn = document.getElementById("clearBtn");
const colorPicker = document.getElementById("colorPicker");
const eraseBtn = document.getElementById("eraseBtn");
const undoBtn = document.getElementById("undoBtn");
const analyzeBtn = document.getElementById("analyzeBtn");
const result = document.getElementById("result");
const busyReaction = document.getElementById("busyReaction");
const analysisModal = document.getElementById("analysisModal");
const loadingState = document.getElementById("loadingState");
const closeModalBtn = document.getElementById("closeModalBtn");
const modalTitle = document.getElementById("modalTitle");
const notFoundReaction = document.getElementById("notFoundReaction");

let drawing = false;
let erasing = false;
const undoStack = [];

function saveUndoState() {
    undoStack.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (undoStack.length > 50) undoStack.shift();
    undoBtn.disabled = false;
}

function updateCursor() {
    const color = erasing ? "#fffefe" : colorPicker.value;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="${color}" stroke="white" stroke-width="3"/><circle cx="12" cy="12" r="5" fill="none" stroke="${color}" stroke-width="1.5"/></svg>`;
    canvas.style.cursor = `url("data:image/svg+xml,${encodeURIComponent(svg)}") 12 12, crosshair`;
}

function canvasPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    const scaleX = canvas.width / canvas.clientWidth;
    const scaleY = canvas.height / canvas.clientHeight;
    return {
        x: (event.clientX - bounds.left - canvas.clientLeft) * scaleX,
        y: (event.clientY - bounds.top - canvas.clientTop) * scaleY
    };
}


// ===============================
// DRAWING
// ===============================

ctx.lineWidth = 5;
ctx.lineCap = "round";
ctx.lineJoin = "round";
ctx.strokeStyle = "#ffffff";
updateCursor();

colorPicker.addEventListener("input", updateCursor);

eraseBtn.addEventListener("click", () => {
    erasing = !erasing;
    eraseBtn.classList.toggle("active", erasing);
    eraseBtn.setAttribute("aria-pressed", String(erasing));
    updateCursor();
});

undoBtn.addEventListener("click", () => {
    const previous = undoStack.pop();
    if (!previous) return;
    ctx.putImageData(previous, 0, 0);
    undoBtn.disabled = undoStack.length === 0;
});


canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.preventDefault();
    saveUndoState();
    drawing = true;
    canvas.setPointerCapture(event.pointerId);
    const point = canvasPoint(event);

    ctx.strokeStyle = colorPicker.value;
    ctx.globalCompositeOperation = erasing ? "destination-out" : "source-over";
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(point.x + 0.01, point.y + 0.01);
    ctx.stroke();
});


canvas.addEventListener("pointermove", (event) => {

    if (!drawing) {
        return;
    }
    event.preventDefault();

    const point = canvasPoint(event);
    ctx.lineTo(point.x, point.y);

    ctx.stroke();
});


canvas.addEventListener("pointerup", (event) => {
    drawing = false;
    if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
    }
});


canvas.addEventListener("pointercancel", () => {
    drawing = false;
});

canvas.addEventListener("lostpointercapture", () => {
    drawing = false;
});


// ===============================
// CLEAR
// ===============================

clearBtn.addEventListener("click", () => {

    saveUndoState();

    ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    ctx.globalCompositeOperation = "source-over";
    result.textContent = "";
    busyReaction.hidden = true;
});


// ===============================
// ANALYZE
// ===============================

analyzeBtn.addEventListener("click", async () => {

    result.textContent = "";
    busyReaction.hidden = true;
    notFoundReaction.hidden = true;
    loadingState.hidden = false;
    modalTitle.textContent = "SketchAI is thinking";
    analysisModal.showModal();

    result.textContent = "🤖 Sending drawing...";

    result.textContent = "";

    // Convert canvas to image
    const image = canvas.toDataURL("image/png");

    // Get Django CSRF token
    const csrfToken = document.querySelector(
        "[name=csrfmiddlewaretoken]"
    ).value;


    try {

        const response = await fetch("/analyze/", {

            method: "POST",

            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken
            },

            body: JSON.stringify({
                image: image
            })

        });


        const data = await response.json();

        console.log("Django response:", data);
        loadingState.hidden = true;

        result.textContent = "🤖 " + data.result;
        busyReaction.hidden = response.status !== 503;

        const guess = (data.result || "").trim();
        const wasNotFound = !data.success || !guess || /could not identify|unable to identify|cannot identify|can't identify|not sure|unknown/i.test(guess);

        if (response.status === 503) {
            modalTitle.textContent = "Ai is having a moment";
        } else if (wasNotFound) {
            modalTitle.textContent = "My circuits got confused";
            result.textContent = "";
            notFoundReaction.hidden = false;
        } else {
            modalTitle.textContent = "AI is delighted!";
            result.textContent = `🤖🎉 I found that! It's ${guess}! 🤩`;
        }


    } catch (error) {

        console.error("Error:", error);
        loadingState.hidden = true;

        result.textContent =
            "❌ Could not send drawing";

    }

});

closeModalBtn.addEventListener("click", () => analysisModal.close());

// ===============================
// CURSOR SNOW
// ===============================

// Keep the page background black and add a lightweight snow trail that sits
// behind the drawing controls without intercepting pointer events.
document.body.style.backgroundColor = "#000000";
const pageContainer = document.querySelector(".container");
if (pageContainer) {
    pageContainer.style.position = "relative";
    pageContainer.style.zIndex = "1";
}

const snowCanvas = document.createElement("canvas");
snowCanvas.setAttribute("aria-hidden", "true");
Object.assign(snowCanvas.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "none",
    zIndex: "0"
});
document.body.prepend(snowCanvas);

const snowCtx = snowCanvas.getContext("2d");
const snowflakes = [];
let snowWidth = 0;
let snowHeight = 0;
let lastSnowX = null;
let lastSnowY = null;
const ambientSnowCount = 150;

function resizeSnowCanvas() {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    snowWidth = window.innerWidth;
    snowHeight = window.innerHeight;
    snowCanvas.width = Math.round(snowWidth * pixelRatio);
    snowCanvas.height = Math.round(snowHeight * pixelRatio);
    snowCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function addSnowflake(x, y) {
    snowflakes.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 12,
        radius: 1 + Math.random() * 3,
        drift: (Math.random() - 0.5) * 0.7,
        fall: 0.35 + Math.random() * 1.1,
        alpha: 0.45 + Math.random() * 0.5,
        life: 55 + Math.random() * 45
    });
}

function addAmbientSnowflake(startAnywhere = false) {
    snowflakes.push({
        x: Math.random() * snowWidth,
        y: startAnywhere ? Math.random() * snowHeight : -8,
        radius: 1.2 + Math.random() * 2.8,
        drift: (Math.random() - 0.5) * 0.55,
        fall: 0.3 + Math.random() * 0.8,
        alpha: 0.4 + Math.random() * 0.5,
        life: 600 + Math.random() * 500,
        ambient: true
    });
}

window.addEventListener("resize", resizeSnowCanvas);
resizeSnowCanvas();
for (let i = 0; i < ambientSnowCount; i += 1) {
    addAmbientSnowflake(true);
}

window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;

    const distance = lastSnowX === null
        ? 1
        : Math.hypot(event.clientX - lastSnowX, event.clientY - lastSnowY);
    const count = Math.min(7, Math.max(1, Math.ceil(distance / 10)));

    for (let i = 0; i < count; i += 1) {
        const progress = (i + 1) / count;
        addSnowflake(
            lastSnowX === null ? event.clientX : lastSnowX + (event.clientX - lastSnowX) * progress,
            lastSnowY === null ? event.clientY : lastSnowY + (event.clientY - lastSnowY) * progress
        );
    }

    lastSnowX = event.clientX;
    lastSnowY = event.clientY;
}, { passive: true });

function animateSnow() {
    snowCtx.clearRect(0, 0, snowWidth, snowHeight);

    if (snowflakes.filter((flake) => flake.ambient).length < ambientSnowCount) {
        addAmbientSnowflake();
    }

    for (let i = snowflakes.length - 1; i >= 0; i -= 1) {
        const flake = snowflakes[i];
        flake.x += flake.drift;
        flake.y += flake.fall;
        flake.life -= 1;
        flake.alpha *= 0.992;

        snowCtx.beginPath();
        snowCtx.fillStyle = `rgba(255, 255, 255, ${flake.alpha})`;
        snowCtx.shadowColor = "rgba(190, 225, 255, 0.8)";
        snowCtx.shadowBlur = 8;
        snowCtx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        snowCtx.fill();

        if (flake.ambient && (flake.life <= 0 || flake.y > snowHeight + 10)) {
            snowflakes.splice(i, 1);
            addAmbientSnowflake();
        } else if (!flake.ambient && (flake.life <= 0 || flake.y > snowHeight + 10)) {
            snowflakes.splice(i, 1);
        }
    }

    snowCtx.shadowBlur = 0;
    requestAnimationFrame(animateSnow);
}

animateSnow();
