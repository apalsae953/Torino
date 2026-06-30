// Shared helpers used across every tool page.

function initNav() {
  var toggle = document.querySelector(".nav-toggle");
  var links = document.querySelector(".nav-links");
  if (!toggle || !links) return;
  toggle.addEventListener("click", function () {
    links.classList.toggle("open");
  });
}

document.addEventListener("DOMContentLoaded", initNav);

function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  var units = ["B", "KB", "MB", "GB"];
  var i = Math.floor(Math.log(bytes) / Math.log(1024));
  var value = bytes / Math.pow(1024, i);
  return value.toFixed(i === 0 ? 0 : 1) + " " + units[i];
}

function triggerDownload(blob, filename) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 4000);
}

// Wires a dropzone + hidden file input together with drag/drop + click-to-browse.
// onFiles receives a FileList-like array every time files are selected/dropped.
function setupDropzone(dropzoneEl, inputEl, onFiles) {
  dropzoneEl.addEventListener("click", function () {
    inputEl.click();
  });

  inputEl.addEventListener("change", function () {
    if (inputEl.files.length) onFiles(Array.from(inputEl.files));
  });

  ["dragenter", "dragover"].forEach(function (evt) {
    dropzoneEl.addEventListener(evt, function (e) {
      e.preventDefault();
      e.stopPropagation();
      dropzoneEl.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach(function (evt) {
    dropzoneEl.addEventListener(evt, function (e) {
      e.preventDefault();
      e.stopPropagation();
      dropzoneEl.classList.remove("dragover");
    });
  });

  dropzoneEl.addEventListener("drop", function (e) {
    var files = Array.from(e.dataTransfer.files || []);
    if (files.length) onFiles(files);
  });
}
