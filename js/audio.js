(function () {
  var dropzone = document.getElementById("dropzone");
  var input = document.getElementById("file-input");
  var fileList = document.getElementById("file-list");
  var optionsBox = document.getElementById("options-box");
  var formatSelect = document.getElementById("format-select");
  var actionRow = document.getElementById("action-row");
  var extractBtn = document.getElementById("extract-btn");
  var resetBtn = document.getElementById("reset-btn");
  var progressBar = document.getElementById("progress-bar");
  var progressFill = document.getElementById("progress-fill");
  var statusText = document.getElementById("status-text");
  var resultCard = document.getElementById("result-card");
  var downloadBtn = document.getElementById("download-btn");

  var currentFile = null;
  var resultBlob = null;
  var resultName = "audio.mp3";
  var ffmpeg = null;

  var CORE_BASE = "vendor/ffmpeg";

  function getFFmpeg() {
    if (!ffmpeg) {
      ffmpeg = new FFmpegWASM.FFmpeg();
      ffmpeg.on("progress", function (p) {
        if (p.progress >= 0 && p.progress <= 1) {
          progressFill.style.width = Math.round(p.progress * 100) + "%";
        }
      });
    }
    return ffmpeg;
  }

  function renderFile(file) {
    fileList.innerHTML = "";
    var li = document.createElement("li");
    li.className = "file-row";
    li.innerHTML =
      '<span class="file-icon">🎬</span>' +
      '<span class="file-meta"><span class="file-name">' +
      file.name +
      '</span><br><span class="file-size">' +
      formatBytes(file.size) +
      "</span></span>" +
      '<button class="remove-btn" title="Quitar">✕</button>';
    li.querySelector(".remove-btn").addEventListener("click", function (e) {
      e.stopPropagation();
      resetUI();
    });
    fileList.appendChild(li);
  }

  function resetUI() {
    currentFile = null;
    resultBlob = null;
    input.value = "";
    fileList.innerHTML = "";
    optionsBox.style.display = "none";
    actionRow.style.display = "none";
    resultCard.classList.remove("active");
    progressBar.classList.remove("active");
    progressFill.style.width = "0%";
    statusText.textContent = "";
    extractBtn.disabled = false;
    extractBtn.textContent = "Extraer audio";
  }

  function onFiles(files) {
    var file = files[0];
    if (!file || file.type.indexOf("video/") !== 0) {
      statusText.textContent = "Selecciona un archivo de vídeo válido.";
      return;
    }
    currentFile = file;
    resultCard.classList.remove("active");
    resultBlob = null;
    statusText.textContent = "";
    renderFile(file);
    optionsBox.style.display = "grid";
    actionRow.style.display = "flex";
  }

  setupDropzone(dropzone, input, onFiles);
  resetBtn.addEventListener("click", resetUI);

  extractBtn.addEventListener("click", function () {
    if (!currentFile) return;
    extractBtn.disabled = true;
    extractBtn.textContent = "Procesando…";
    progressBar.classList.add("active");
    progressFill.style.width = "0%";

    var engine = getFFmpeg();
    var format = formatSelect.value;
    var inputName = "input" + (currentFile.name.match(/\.[^.]+$/) || [".mp4"])[0];
    var outputName = "output." + format;

    Promise.resolve()
      .then(function () {
        if (engine.loaded) return;
        statusText.textContent = "Descargando motor de conversión…";
        return Promise.all([
          FFmpegUtil.toBlobURL(CORE_BASE + "/ffmpeg-core.js", "text/javascript"),
          FFmpegUtil.toBlobURL(CORE_BASE + "/ffmpeg-core.wasm", "application/wasm"),
        ]).then(function (urls) {
          return engine.load({ coreURL: urls[0], wasmURL: urls[1] });
        });
      })
      .then(function () {
        statusText.textContent = "Leyendo el vídeo…";
        return FFmpegUtil.fetchFile(currentFile);
      })
      .then(function (data) {
        return engine.writeFile(inputName, data);
      })
      .then(function () {
        statusText.textContent = "Extrayendo audio…";
        var args =
          format === "mp3"
            ? ["-i", inputName, "-vn", "-acodec", "libmp3lame", "-q:a", "2", outputName]
            : ["-i", inputName, "-vn", "-acodec", "pcm_s16le", outputName];
        return engine.exec(args);
      })
      .then(function () {
        return engine.readFile(outputName);
      })
      .then(function (data) {
        var mime = format === "mp3" ? "audio/mpeg" : "audio/wav";
        resultBlob = new Blob([data.buffer], { type: mime });
        resultName = currentFile.name.replace(/\.[^.]+$/, "") + "." + format;
        return Promise.all([
          engine.deleteFile(inputName).catch(function () {}),
          engine.deleteFile(outputName).catch(function () {}),
        ]);
      })
      .then(function () {
        progressFill.style.width = "100%";
        statusText.textContent = "¡Listo!";
        resultCard.classList.add("active");
        extractBtn.disabled = false;
        extractBtn.textContent = "Extraer audio";
      })
      .catch(function (err) {
        console.error(err);
        statusText.textContent =
          "Ocurrió un error al procesar el vídeo. Inténtalo con otro archivo.";
        extractBtn.disabled = false;
        extractBtn.textContent = "Extraer audio";
        progressBar.classList.remove("active");
      });
  });

  downloadBtn.addEventListener("click", function () {
    if (!resultBlob) return;
    triggerDownload(resultBlob, resultName);
  });
})();
