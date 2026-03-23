const DB = "cinematica";
const STORE = "videos";

let db;
let currentUser = { role: "guest" }; // default guest

// INIT DB
function initDB() {
    return new Promise((res, rej) => {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = e => {
            db = e.target.result;
            db.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
        };
        req.onsuccess = e => {
            db = e.target.result;
            render();
            res();
        };
        req.onerror = rej;
    });
}

// LOGIN
function loginGuest() {
    currentUser = { role: "guest" };
    document.getElementById("userInfo").innerText = "Siz Гость sifatida kirdingiz";
    document.getElementById("uploadDiv").classList.add("hidden");
    render();
}

function loginCreator() {
    const code = document.getElementById("creatorCode").value;
    if(code==="neodrip") {
        currentUser = { role: "creator" };
        document.getElementById("userInfo").innerText = "Siz Создатели sifatida kirdingiz";
        document.getElementById("uploadDiv").classList.remove("hidden");
    } else {
        alert("Xato maxfiy kod");
        return;
    }
}

// ADD VIDEO
function addVideo(file) {
    if(currentUser.role!=="creator") return;

    const reader = new FileReader();
    reader.onload = () => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).add({
            name: file.name,
            data: reader.result,
            category: guessCategory(file.name),
            date: Date.now(),
            uploadedBy: "creator"
        });
        tx.oncomplete = render;
    };
    reader.readAsDataURL(file);
}

// AUTO CATEGORY
function guessCategory(name){
    name = name.toLowerCase();
    if(name.includes("anime")) return "anime";
    if(name.includes("series")) return "series";
    return "movie";
}

// GET ALL
function getVideos(){
    return new Promise(res=>{
        const tx = db.transaction(STORE,"readonly");
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = ()=> res(req.result);
    });
}

// DELETE
function del(id){
    if(currentUser.role!=="creator") return;
    const tx = db.transaction(STORE,"readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = render;
}

// FAVORITES
function toggleFav(id){
    let favs = JSON.parse(localStorage.getItem("favs")||"[]");
    favs.includes(id)
        ? favs = favs.filter(f=>f!==id)
        : favs.push(id);
    localStorage.setItem("favs", JSON.stringify(favs));
    render();
}

// RENDER
async function render(filter="all"){
    const grid = document.getElementById("grid");
    let vids = await getVideos();
    const favs = JSON.parse(localStorage.getItem("favs")||"[]");

    if(filter==="fav") vids = vids.filter(v=>favs.includes(v.id));
    else if(filter!=="all") vids = vids.filter(v=>v.category===filter);

    if(!vids.length){
        grid.innerHTML = "Нет видео";
        return;
    }

    grid.innerHTML = vids.map(v=>`
        <div class="bg-base-100 p-2 rounded shadow">

            <video src="${v.data}" class="h-40 w-full object-cover rounded"
                onclick="play('${v.data}','${v.name}',${v.id})"></video>

            <p class="text-sm mt-1">${v.name}</p>
            <small>${v.uploadedBy}</small>

            ${currentUser.role==="creator" ? `
            <div class="flex gap-1 mt-2">
                <button onclick="play('${v.data}','${v.name}',${v.id})"
                    class="btn btn-xs btn-primary">▶</button>
                <button onclick="del(${v.id})"
                    class="btn btn-xs btn-error">🗑</button>
                <button onclick="toggleFav(${v.id})"
                    class="btn btn-xs ${favs.includes(v.id) ? 'btn-warning':''}">⭐</button>
            </div>` : ""}
        </div>
    `).join("");
}

// PLAY + RESUME
function play(src, name, id){
    const player = document.getElementById("player");
    player.src = src;
    document.getElementById("title").innerText = name;
    const saved = localStorage.getItem("time_"+id);
    if(saved) player.currentTime = saved;
    player.ontimeupdate = ()=> localStorage.setItem("time_"+id, player.currentTime);
    document.getElementById("modal").showModal();
}

function closeModal(){ document.getElementById("modal").close(); }

// SEARCH
document.getElementById("searchInput").addEventListener("input", async e=>{
    const val = e.target.value.toLowerCase();
    const vids = await getVideos();
    const filtered = vids.filter(v=>v.name.toLowerCase().includes(val));
    document.getElementById("grid").innerHTML = filtered.map(v=>`
        <div class="bg-base-100 p-2 rounded">
            <video src="${v.data}" onclick="play('${v.data}','${v.name}',${v.id})"></video>
            <p>${v.name}</p>
        </div>
    `).join("");
});

// FILTERS
function filterCategory(cat){ render(cat); }
function showFavorites(){ render("fav"); }

// THEME
function toggleTheme(){
    const html = document.documentElement;
    const t = html.getAttribute("data-theme")==="dark"?"light":"dark";
    html.setAttribute("data-theme", t);
    localStorage.setItem("theme", t);
    document.getElementById("themeIcon").className = t==="dark"?"fas fa-sun":"fas fa-moon";
}

// LOAD THEME
(function(){
    const t = localStorage.getItem("theme")||"light";
    document.documentElement.setAttribute("data-theme", t);
    window.onload = ()=> document.getElementById("themeIcon").className = t==="dark"?"fas fa-sun":"fas fa-moon";
})();

// EVENTS
document.getElementById("videoInput").addEventListener("change", e=>{ [...e.target.files].forEach(addVideo); });

// START
initDB();