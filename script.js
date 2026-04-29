const send = document.querySelector("#send-prompt");
const input = document.querySelector("#input");
const chat = document.querySelector(".chat");
const form = document.querySelector("form");
const fileInput = document.querySelector("#file-input");
const uploadBtn = document.querySelector("#upload-file");
const stopBtn = document.querySelector("#stop-btn");
const deleteBtn = document.querySelector("#delete-chat");
const imagePreviewBox = document.querySelector("#image-preview-box");
const darkmode = document.querySelector("#dark-mode");
const lightmode = document.querySelector("#light-mode");
const container = document.querySelector(".container");

const API_KEY = "AIzaSyC8UyI2-XiFIOtxTMYx26kzSnAy0v_zRWM";
const URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

const conversationHistory = [];
let selectedImageBase64 = null;  // stores base64 of selected image
let selectedImageType = null;    // stores mime type e.g. image/png
let abortController = null;      // for stop button
let typeWriterInterval = null;   // for stopping typewriter too

uploadBtn.addEventListener("click", () => {
    fileInput.click();
});

fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = (e) => {
        const base64 = e.target.result.split(",")[1];
        selectedImageBase64 = base64;
        selectedImageType = file.type;

        // Check file type
        if (file.type.startsWith("image/")) {
            // IMAGE PREVIEW
            imagePreviewBox.innerHTML = `
                <div class="preview-wrapper">
                    <img src="${e.target.result}" class="preview-img">
                    <button id="remove-img">
                        <span class="material-symbols-outlined">close</span>
                    </button>
                </div>
            `;
        } else {
            // OTHER FILE PREVIEW
            imagePreviewBox.innerHTML = `
                <div class="file-preview">
                    <span class="material-symbols-outlined">description</span>
                    <p>${file.name}</p>
                    <button id="remove-img">
                        <span class="material-symbols-outlined">close</span>
                    </button>
                </div>
            `;
        }

        document.querySelector("#remove-img").addEventListener("click", clearImage);
    };

    reader.readAsDataURL(file);
    fileInput.value = "";
});

function clearImage() {
    selectedImageBase64 = null;
    selectedImageType = null;
    imagePreviewBox.innerHTML = "";
}

async function sendMessage() {
    const usertext = input.value.trim();
    if (!usertext && !selectedImageBase64) return;

    container.classList.add("hide-intro");
    const userDiv = document.createElement("div");
    userDiv.classList.add("user");

    if (selectedImageBase64) {
        if (selectedImageType.startsWith("image/")) {
            const imgEl = document.createElement("img");
            imgEl.src = `data:${selectedImageType};base64,${selectedImageBase64}`;
            imgEl.classList.add("chat-image");
            userDiv.appendChild(imgEl);
        } else {
            const fileDiv = document.createElement("div");
            fileDiv.classList.add("chat-file");

            fileDiv.innerHTML = `
            <span class="material-symbols-outlined">description</span>
            <p>File attached</p>
        `;

            userDiv.appendChild(fileDiv);
        }
    }

    if (usertext) {
        const userMsg = document.createElement("p");
        userMsg.textContent = usertext;
        userDiv.appendChild(userMsg);
    }

    chat.appendChild(userDiv);
    input.value = "";

    const Gemini = document.createElement("div");
    Gemini.classList.add("Gemini");

    const image = document.createElement("img");
    image.src = "gemini-chatbot-logo.svg";
    image.classList.add("rotate");

    const GeminiMsg = document.createElement("p");
    GeminiMsg.textContent = "Just a sec...";

    Gemini.appendChild(image);
    Gemini.appendChild(GeminiMsg);
    chat.appendChild(Gemini);

    chat.scrollTop = chat.scrollHeight;

    const parts = [];
    if (usertext) parts.push({ text: usertext });
    if (selectedImageBase64) {
        parts.push({
            inline_data: {
                mime_type: selectedImageType,
                data: selectedImageBase64
            }
        });
    }

    conversationHistory.push({ role: "user", parts });
    clearImage(); // clear img after sending 

    send.style.display = "none";
    stopBtn.style.display = "flex";

    abortController = new AbortController();

    try {
        const res = await fetch(URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: conversationHistory
            }),
            signal: abortController.signal
        });
        const data = await res.json();
        // console.log(data);
        const reply = data.candidates[0].content.parts[0].text;
        image.classList.remove("rotate");
        typeWriter(GeminiMsg, reply);

        conversationHistory.push({
            "role": "model",
            parts: [{ text: reply }]
        });

    }
    catch (error) {
        if (error.name === "AbortError") {
            GeminiMsg.textContent = "Response stopped.";
        } else {
            GeminiMsg.textContent = "Something went wrong. Try again.";
        }
        image.classList.remove("rotate");
        conversationHistory.pop();

    }
    finally {
        send.style.display = "flex";
        stopBtn.style.display = "none";
        chat.scrollTop = chat.scrollHeight;
    }
};

stopBtn.addEventListener("click", () => {
    if (abortController) abortController.abort();
    if (typeWriterInterval) {
        clearInterval(typeWriterInterval);
        typeWriterInterval = null;
    }
    send.style.display = "flex";
    stopBtn.style.display = "none";
});

deleteBtn.addEventListener("click", () => {
    chat.innerHTML = "";
    conversationHistory.length = 0;
    clearImage();
    container.classList.remove("hide-intro");
    if (typeWriterInterval) clearInterval(typeWriterInterval);
    if (abortController) abortController.abort();
    send.style.display = "flex";
    stopBtn.style.display = "none";
});

function parseMarkdown(text) {
    return text
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")       // **bold**
        .replace(/\*(.+?)\*/g, "<em>$1</em>")                    // *italic*
        .replace(/`([^`]+)`/g, "<code>$1</code>")                // `inline code`
        .replace(/```[\w]*\n?([\s\S]*?)```/g, "<pre><code>$1</code></pre>") // ```code block```
        .replace(/^### (.+)/gm, "<h3>$1</h3>")                  // ### heading
        .replace(/^## (.+)/gm, "<h2>$1</h2>")                   // ## heading
        .replace(/^# (.+)/gm, "<h1>$1</h1>")                    // # heading
        .replace(/^\* (.+)/gm, "<li>$1</li>")                   // * list item
        .replace(/(<li>.*<\/li>)/gs, "<ul>$1</ul>")             // wrap in <ul>
        .replace(/\n/g, "<br>");                                  // line breaks
}

function typeWriter(element, rawText, speed = 20) {
    element.innerHTML = "";
    const words = rawText.split(" ");
    let i = 0;

    typeWriterInterval = setInterval(() => {
        if (i >= words.length) {
            clearInterval(typeWriterInterval);
            typeWriterInterval = null;
            element.innerHTML = parseMarkdown(rawText);
            return;
        }

        const partial = words.slice(0, i + 1).join(" ");
        element.innerHTML = parseMarkdown(partial);
        i++;
        chat.scrollTop = chat.scrollHeight;

    }, speed);
}

window.addEventListener("load", () => {
    document.body.classList.add("loaded");
});
form.addEventListener("submit", (e) => {
    e.preventDefault();
    sendMessage();
});

send.addEventListener("click", (e) => {
    e.preventDefault();
    sendMessage();
});

darkmode.addEventListener("click", () => {
    document.body.classList.add("dark");
    darkmode.style.display = "none";
    lightmode.style.display = "flex";
});

lightmode.addEventListener("click", () => {
    document.body.classList.remove("dark");
    darkmode.style.display = "flex";
    lightmode.style.display = "none";
});