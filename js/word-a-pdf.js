(function () {
  var dropzone = document.getElementById("dropzone");
  var input = document.getElementById("file-input");
  var fileList = document.getElementById("file-list");
  var actionRow = document.getElementById("action-row");
  var convertBtn = document.getElementById("convert-btn");
  var resetBtn = document.getElementById("reset-btn");
  var progressBar = document.getElementById("progress-bar");
  var progressFill = document.getElementById("progress-fill");
  var statusText = document.getElementById("status-text");
  var resultCard = document.getElementById("result-card");
  var downloadBtn = document.getElementById("download-btn");

  var currentFile = null;
  var resultBlob = null;

  function setProgress(pct) {
    progressBar.classList.add("active");
    progressFill.style.width = pct + "%";
  }

  function resetUI() {
    currentFile = null;
    resultBlob = null;
    input.value = "";
    fileList.innerHTML = "";
    actionRow.style.display = "none";
    resultCard.classList.remove("active");
    progressBar.classList.remove("active");
    progressFill.style.width = "0%";
    statusText.textContent = "";
    convertBtn.disabled = false;
    convertBtn.textContent = "Convertir a PDF";
  }

  function renderFile(file) {
    fileList.innerHTML = "";
    var li = document.createElement("li");
    li.className = "file-row";
    li.innerHTML =
      '<span class="file-icon">📄</span>' +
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

  function onFiles(files) {
    var file = files[0];
    if (!file) return;
    if (!/\.docx$/i.test(file.name)) {
      statusText.textContent = "Solo se admiten archivos .docx por ahora.";
      return;
    }
    currentFile = file;
    resultCard.classList.remove("active");
    resultBlob = null;
    statusText.textContent = "";
    renderFile(file);
    actionRow.style.display = "flex";
  }

  setupDropzone(dropzone, input, onFiles);

  resetBtn.addEventListener("click", resetUI);

  convertBtn.addEventListener("click", function () {
    if (!currentFile) return;
    convertBtn.disabled = true;
    convertBtn.textContent = "Convirtiendo…";
    setProgress(15);
    statusText.textContent = "Leyendo el documento…";

    var reader = new FileReader();
    reader.onload = function (e) {
      mammoth
        .convertToHtml({ arrayBuffer: e.target.result })
        .then(function (result) {
          setProgress(45);
          statusText.textContent = "Generando el PDF…";

          var wrapper = document.createElement("div");
          wrapper.style.padding = "32px";
          wrapper.style.fontFamily = "Calibri, Arial, sans-serif";
          wrapper.style.fontSize = "14px";
          wrapper.style.color = "#111";
          wrapper.style.background = "#fff";
          wrapper.innerHTML = result.value;

          var opt = {
            margin: 10,
            filename: currentFile.name.replace(/\.docx$/i, ".pdf"),
            image: { type: "jpeg", quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
            pagebreak: { mode: ["css", "legacy"] },
          };

          html2pdf()
            .set(opt)
            .from(wrapper)
            .outputPdf("blob")
            .then(function (blob) {
              setProgress(100);
              resultBlob = blob;
              statusText.textContent = "¡Listo!";
              resultCard.classList.add("active");
              convertBtn.disabled = false;
              convertBtn.textContent = "Convertir a PDF";
            })
            .catch(function (err) {
              console.error(err);
              statusText.textContent =
                "Ocurrió un error generando el PDF. Inténtalo de nuevo.";
              convertBtn.disabled = false;
              convertBtn.textContent = "Convertir a PDF";
              progressBar.classList.remove("active");
            });
        })
        .catch(function (err) {
          console.error(err);
          statusText.textContent =
            "No se pudo leer el documento. Verifica que sea un .docx válido.";
          convertBtn.disabled = false;
          convertBtn.textContent = "Convertir a PDF";
          progressBar.classList.remove("active");
        });
    };
    reader.readAsArrayBuffer(currentFile);
  });

  downloadBtn.addEventListener("click", function () {
    if (!resultBlob || !currentFile) return;
    triggerDownload(resultBlob, currentFile.name.replace(/\.docx$/i, ".pdf"));
  });
})();
