// Inisialisasi peta Leaflet
const map = L.map("map").setView([-6.2, 106.8], 12);

// Tile layer OpenStreetMap
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 18,
}).addTo(map);

// URL API backend kamu (Railway)
const API_URL = "https://gis-backend-production.up.railway.app/locations";

let editingLocationId = null;
let markers = {};
const markersClusterGroup = L.markerClusterGroup();
map.addLayer(markersClusterGroup);

// Load marker dari backend dengan filter dan pencarian
async function loadMarkers() {
  const selectedCategory = document.getElementById("categoryFilter").value;
  const searchText = document.getElementById("searchBox").value.toLowerCase();

  let url = API_URL;
  if (selectedCategory && selectedCategory.trim() !== "") {
    url += `?category=${encodeURIComponent(selectedCategory)}`;
  }

  try {
    const res = await fetch(url);
    const data = await res.json();

    markersClusterGroup.clearLayers();
    markers = {};
    document.getElementById("locationList").innerHTML = "";

    data
      .filter((loc) => loc.name.toLowerCase().includes(searchText))
      .forEach((loc) => {
        createMarker(loc);
        addLocationToList(loc);
      });
  } catch (error) {
    console.error("Error loading markers:", error);
  }
}

// Membuat marker dan popup untuk setiap lokasi
function createMarker(location) {
  const marker = L.marker([location.latitude, location.longitude], {
    draggable: false,
  });

  marker.bindPopup(`
    <b>${location.name}</b><br/>
    <i>Kategori: ${location.category}</i><br/>
    <button class="edit-btn" onclick="openEditForm('${location._id}', '${location.name}', ${location.latitude}, ${location.longitude}, '${location.category}')">Edit</button>
    <button class="delete-btn" onclick="deleteLocation('${location._id}')">Hapus</button>
  `);

  markersClusterGroup.addLayer(marker);
  markers[location._id] = marker;
}

// Tambah lokasi di sidebar daftar
function addLocationToList(location) {
  const li = document.createElement("li");
  li.textContent = location.name;
  li.onclick = () => {
    map.setView([location.latitude, location.longitude], 16);
    markers[location._id].openPopup();
  };
  document.getElementById("locationList").appendChild(li);
}

// Event filter dan pencarian
document.getElementById("searchBox").addEventListener("input", loadMarkers);
document.getElementById("categoryFilter").addEventListener("change", loadMarkers);

// Klik peta untuk tambah lokasi baru
map.on("click", (e) => {
  const { lat, lng } = e.latlng;
  openAddForm(lat, lng);
});

// Form tambah lokasi baru
function openAddForm(lat, lng) {
  editingLocationId = null;
  const formHtml = `
    <div class="form-popup">
      <h4>Tambah Lokasi UMKM / Kuliner</h4>
      <input type="text" id="locName" placeholder="Nama tempat" /><br />
      <label for="locCategory">Kategori:</label>
      <select id="locCategory">
        <option value="Warung Makan">Warung Makan</option>
        <option value="Kafe">Kafe</option>
        <option value="Restoran">Restoran</option>
        <option value="Pedagang Kaki Lima">Pedagang Kaki Lima</option>
        <option value="Toko Oleh-Oleh">Toko Oleh-Oleh</option>
        <option value="Pasar Tradisional">Pasar Tradisional</option>
      </select>
      <div style="text-align:right; margin-top: 8px;">
        <button class="save-btn" onclick="saveLocation(${lat}, ${lng})">Simpan</button>
        <button class="cancel-btn" onclick="map.closePopup()">Batal</button>
      </div>
    </div>
  `;

  L.popup()
    .setLatLng([lat, lng])
    .setContent(formHtml)
    .openOn(map);
}

// Form edit lokasi
function openEditForm(id, oldName, lat, lng, oldCategory) {
  editingLocationId = id;
  const marker = markers[id];
  marker.dragging.enable();

  marker.off("dragend");
  marker.on("dragend", async function (e) {
    const newLatLng = e.target.getLatLng();
    await updateLocationPosition(id, newLatLng.lat, newLatLng.lng);
    loadMarkers();
    showToast("Posisi lokasi berhasil diperbarui");
  });

  const formHtml = `
    <div class="form-popup">
      <h4>Edit Lokasi UMKM / Kuliner</h4>
      <input type="text" id="locName" value="${oldName}" /><br />
      <label for="locCategory">Kategori:</label>
      <select id="locCategory">
        <option value="Warung Makan" ${oldCategory === "Warung Makan" ? "selected" : ""}>Warung Makan</option>
        <option value="Kafe" ${oldCategory === "Kafe" ? "selected" : ""}>Kafe</option>
        <option value="Restoran" ${oldCategory === "Restoran" ? "selected" : ""}>Restoran</option>
        <option value="Pedagang Kaki Lima" ${oldCategory === "Pedagang Kaki Lima" ? "selected" : ""}>Pedagang Kaki Lima</option>
        <option value="Toko Oleh-Oleh" ${oldCategory === "Toko Oleh-Oleh" ? "selected" : ""}>Toko Oleh-Oleh</option>
        <option value="Pasar Tradisional" ${oldCategory === "Pasar Tradisional" ? "selected" : ""}>Pasar Tradisional</option>
      </select>
      <div style="text-align:right; margin-top: 8px;">
        <button class="save-btn" onclick="saveEditedLocation()">Simpan</button>
        <button class="cancel-btn" onclick="closeEditMode()">Batal</button>
      </div>
    </div>
  `;

  marker.bindPopup(formHtml).openPopup();
}

// Simpan lokasi baru
async function saveLocation(lat, lng) {
  const name = document.getElementById("locName").value.trim();
  const category = document.getElementById("locCategory").value;
  if (!name) {
    alert("Nama tempat wajib diisi!");
    return;
  }

  await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, latitude: lat, longitude: lng, category }),
  });

  map.closePopup();
  loadMarkers();
  showToast("Lokasi berhasil ditambahkan");
}

// Simpan edit lokasi
async function saveEditedLocation() {
  const name = document.getElementById("locName").value.trim();
  const category = document.getElementById("locCategory").value;
  if (!name) {
    alert("Nama tempat wajib diisi!");
    return;
  }

  await fetch(`${API_URL}/${editingLocationId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, category }),
  });

  closeEditMode();
  loadMarkers();
  showToast("Lokasi berhasil diubah");
}

// Tutup mode edit
function closeEditMode() {
  if (editingLocationId && markers[editingLocationId]) {
    markers[editingLocationId].dragging.disable();
    markers[editingLocationId].closePopup();
  }
  editingLocationId = null;
}

// Update posisi marker
async function updateLocationPosition(id, lat, lng) {
  await fetch(`${API_URL}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ latitude: lat, longitude: lng }),
  });
}

// Hapus lokasi
async function deleteLocation(id) {
  if (!confirm("Yakin ingin menghapus lokasi ini?")) return;

  await fetch(`${API_URL}/${id}`, {
    method: "DELETE",
  });

  loadMarkers();
  showToast("Lokasi berhasil dihapus");
}

// Notifikasi toast
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = "show";
  setTimeout(() => {
    toast.className = toast.className.replace("show", "");
  }, 3000);
}

// Modal panduan
const guideModal = document.getElementById("guideModal");
const btnGuide = document.getElementById("btnGuide");
const closeGuide = document.getElementById("closeGuide");

btnGuide.onclick = () => {
  guideModal.style.display = "block";
};

closeGuide.onclick = () => {
  guideModal.style.display = "none";
};

window.onclick = (event) => {
  if (event.target == guideModal) {
    guideModal.style.display = "none";
  }
};

// Load marker saat awal
loadMarkers();
