(function () {
  var dropzone = document.getElementById("dropzone");
  var input = document.getElementById("file-input");
  var fileList = document.getElementById("file-list");
  var actionRow = document.getElementById("action-row");
  var processBtn = document.getElementById("process-btn");
  var resetBtn = document.getElementById("reset-btn");
  var progressBar = document.getElementById("progress-bar");
  var progressFill = document.getElementById("progress-fill");
  var statusText = document.getElementById("status-text");
  var resultCard = document.getElementById("result-card");
  var resultText = document.getElementById("result-text");
  var downloadBtn = document.getElementById("download-btn");
  var formatSelect = document.getElementById("format-select");
  var qualityRange = document.getElementById("quality-range");
  var qualityValue = document.getElementById("quality-value");

  var items = []; // { file, row, resultBlob, resultName }

  qualityRange.addEventListener("input", function () {
    qualityValue.textContent = qualityRange.value + "%";
  });

  function extFor(mime) {
    if (mime === "image/jpeg") return "jpg";
    if (mime === "image/png") return "png";
    if (mime === "image/webp") return "webp";
    return "img";
  }

  function renderItems() {
    fileList.innerHTML = "";
    items.forEach(function (item, idx) {
      var li = document.createElement("li");
      li.className = "file-row";
      var sizeInfo = formatBytes(item.file.size);
      if (item.resultBlob) {
        var diff = item.file.size - item.resultBlob.size;
        var pct = item.file.size > 0 ? Math.round((diff / item.file.size) * 100) : 0;
        sizeInfo +=
          " → " +
          formatBytes(item.resultBlob.size) +
          (pct > 0 ? " (-" + pct + "%)" : pct < 0 ? " (+" + Math.abs(pct) + "%)" : "");
      }
      li.innerHTML =
        '<span class="file-icon">🖼️</span>' +
        '<span class="file-meta"><span class="file-name">' +
        item.file.name +
        '</span><br><span class="file-size">' +
        sizeInfo +
        "</span></span>" +
        '<button class="remove-btn" title="Quitar">✕</button>';
      li.querySelector(".remove-btn").addEventListener("click", function (e) {
        e.stopPropagation();
        items.splice(idx, 1);
        renderItems();
        if (items.length === 0) resetUI();
      });
      fileList.appendChild(li);
    });
  }

  function onFiles(files) {
    files.forEach(function (file) {
      if (file.type.indexOf("image/") === 0) {
        items.push({ file: file, resultBlob: null, resultName: null });
      }
    });
    resultCard.classList.remove("active");
    renderItems();
    actionRow.style.display = items.length ? "flex" : "none";
  }

  setupDropzone(dropzone, input, onFiles);

  function resetUI() {
    items = [];
    input.value = "";
    fileList.innerHTML = "";
    actionRow.style.display = "none";
    resultCard.classList.remove("active");
    progressBar.classList.remove("active");
    progressFill.style.width = "0%";
    statusText.textContent = "";
    processBtn.disabled = false;
    processBtn.textContent = "Procesar imágenes";
  }

  resetBtn.addEventListener("click", resetUI);

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = function (err) {
        URL.revokeObjectURL(url);
        reject(err);
      };
      img.src = url;
    });
  }

  function processOne(item) {
    var targetMime =
      formatSelect.value === "original"
        ? item.file.type.indexOf("image/") === 0
          ? item.file.type
          : "image/jpeg"
        : formatSelect.value;
    if (targetMime === "image/gif" || targetMime === "image/bmp") {
      targetMime = "image/png";
    }
    var quality = Number(qualityRange.value) / 100;

    return loadImage(item.file).then(function (img) {
      var canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      var ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      return new Promise(function (resolve) {
        canvas.toBlob(
          function (blob) {
            item.resultBlob = blob;
            var baseName = item.file.name.replace(/\.[^.]+$/, "");
            item.resultName = baseName + "." + extFor(targetMime);
            resolve();
          },
          targetMime,
          targetMime === "image/png" ? undefined : quality
        );
      });
    });
  }

  processBtn.addEventListener("click", function () {
    if (!items.length) return;
    processBtn.disabled = true;
    processBtn.textContent = "Procesando…";
    progressBar.classList.add("active");
    progressFill.style.width = "0%";

    var done = 0;
    function next(idx) {
      if (idx >= items.length) {
        progressFill.style.width = "100%";
        statusText.textContent = "¡Listo!";
        renderItems();
        resultText.textContent =
          items.length === 1
            ? "Tu imagen está lista."
            : items.length + " imágenes listas.";
        downloadBtn.textContent =
          items.length === 1 ? "Descargar imagen" : "Descargar todo (.zip)";
        resultCard.classList.add("active");
        processBtn.disabled = false;
        processBtn.textContent = "Procesar imágenes";
        return;
      }
      statusText.textContent =
        "Procesando " + (idx + 1) + " de " + items.length + "…";
      processOne(items[idx]).then(function () {
        done++;
        progressFill.style.width = Math.round((done / items.length) * 100) + "%";
        next(idx + 1);
      });
    }
    next(0);
  });

  downloadBtn.addEventListener("click", function () {
    var ready = items.filter(function (i) {
      return i.resultBlob;
    });
    if (!ready.length) return;

    if (ready.length === 1) {
      triggerDownload(ready[0].resultBlob, ready[0].resultName);
      return;
    }

    var zip = new JSZip();
    ready.forEach(function (item) {
      zip.file(item.resultName, item.resultBlob);
    });
    statusText.textContent = "Generando ZIP…";
    zip.generateAsync({ type: "blob" }).then(function (content) {
      statusText.textContent = "¡Listo!";
      triggerDownload(content, "imagenes-torino.zip");
    });
  });
})();
