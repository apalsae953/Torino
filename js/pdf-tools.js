(function () {
  var PDFDocument = PDFLib.PDFDocument;

  // ---------- Tabs ----------
  var tabBtns = document.querySelectorAll(".tab-btn");
  var tabPanels = document.querySelectorAll(".tab-panel");
  tabBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      tabBtns.forEach(function (b) {
        b.classList.remove("active");
      });
      tabPanels.forEach(function (p) {
        p.classList.remove("active");
      });
      btn.classList.add("active");
      document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
    });
  });

  function renderFileRow(container, file, onRemove) {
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
      onRemove();
    });
    container.appendChild(li);
  }

  function parsePageRange(rangeStr, pageCount) {
    var indices = [];
    if (!rangeStr || !rangeStr.trim()) {
      for (var i = 0; i < pageCount; i++) indices.push(i);
      return indices;
    }
    var parts = rangeStr.split(",");
    parts.forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var m = part.match(/^(\d+)\s*-\s*(\d+)$/);
      if (m) {
        var start = Math.max(1, parseInt(m[1], 10));
        var end = Math.min(pageCount, parseInt(m[2], 10));
        for (var p = start; p <= end; p++) indices.push(p - 1);
      } else if (/^\d+$/.test(part)) {
        var n = parseInt(part, 10);
        if (n >= 1 && n <= pageCount) indices.push(n - 1);
      }
    });
    return Array.from(new Set(indices)).sort(function (a, b) {
      return a - b;
    });
  }

  // ============================================================
  // MERGE
  // ============================================================
  (function () {
    var dropzone = document.getElementById("merge-dropzone");
    var input = document.getElementById("merge-input");
    var fileList = document.getElementById("merge-file-list");
    var actionRow = document.getElementById("merge-action-row");
    var mergeBtn = document.getElementById("merge-btn");
    var resetBtn = document.getElementById("merge-reset-btn");
    var progressBar = document.getElementById("merge-progress-bar");
    var progressFill = document.getElementById("merge-progress-fill");
    var statusText = document.getElementById("merge-status-text");
    var resultCard = document.getElementById("merge-result-card");
    var downloadBtn = document.getElementById("merge-download-btn");

    var files = [];
    var resultBlob = null;

    function render() {
      fileList.innerHTML = "";
      files.forEach(function (file, idx) {
        renderFileRow(fileList, file, function () {
          files.splice(idx, 1);
          render();
          actionRow.style.display = files.length >= 2 ? "flex" : "none";
        });
      });
    }

    function onFiles(newFiles) {
      newFiles.forEach(function (f) {
        if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) files.push(f);
      });
      resultCard.classList.remove("active");
      render();
      actionRow.style.display = files.length >= 2 ? "flex" : "none";
      statusText.textContent =
        files.length === 1 ? "Añade al menos un PDF más para unir." : "";
    }

    setupDropzone(dropzone, input, onFiles);

    resetBtn.addEventListener("click", function () {
      files = [];
      resultBlob = null;
      input.value = "";
      fileList.innerHTML = "";
      actionRow.style.display = "none";
      resultCard.classList.remove("active");
      progressBar.classList.remove("active");
      progressFill.style.width = "0%";
      statusText.textContent = "";
      mergeBtn.disabled = false;
      mergeBtn.textContent = "Unir PDFs";
    });

    mergeBtn.addEventListener("click", function () {
      if (files.length < 2) return;
      mergeBtn.disabled = true;
      mergeBtn.textContent = "Uniendo…";
      progressBar.classList.add("active");
      progressFill.style.width = "10%";
      statusText.textContent = "Procesando " + files.length + " archivos…";

      PDFDocument.create()
        .then(function (mergedPdf) {
          var chain = Promise.resolve();
          files.forEach(function (file, idx) {
            chain = chain
              .then(function () {
                return file.arrayBuffer();
              })
              .then(function (buf) {
                return PDFDocument.load(buf);
              })
              .then(function (srcDoc) {
                return mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
              })
              .then(function (pages) {
                pages.forEach(function (p) {
                  mergedPdf.addPage(p);
                });
                progressFill.style.width =
                  Math.round(((idx + 1) / files.length) * 90) + "%";
              });
          });
          return chain.then(function () {
            return mergedPdf.save();
          });
        })
        .then(function (bytes) {
          resultBlob = new Blob([bytes], { type: "application/pdf" });
          progressFill.style.width = "100%";
          statusText.textContent = "¡Listo!";
          resultCard.classList.add("active");
          mergeBtn.disabled = false;
          mergeBtn.textContent = "Unir PDFs";
        })
        .catch(function (err) {
          console.error(err);
          statusText.textContent =
            "No se pudieron unir los PDF. Verifica que los archivos no estén dañados o protegidos.";
          mergeBtn.disabled = false;
          mergeBtn.textContent = "Unir PDFs";
          progressBar.classList.remove("active");
        });
    });

    downloadBtn.addEventListener("click", function () {
      if (!resultBlob) return;
      triggerDownload(resultBlob, "documento-unido.pdf");
    });
  })();

  // ============================================================
  // SPLIT / EXTRACT
  // ============================================================
  (function () {
    var dropzone = document.getElementById("split-dropzone");
    var input = document.getElementById("split-input");
    var fileList = document.getElementById("split-file-list");
    var optionsBox = document.getElementById("split-options");
    var pageRangeInput = document.getElementById("page-range");
    var actionRow = document.getElementById("split-action-row");
    var extractBtn = document.getElementById("extract-btn");
    var splitEachBtn = document.getElementById("split-each-btn");
    var resetBtn = document.getElementById("split-reset-btn");
    var progressBar = document.getElementById("split-progress-bar");
    var progressFill = document.getElementById("split-progress-fill");
    var statusText = document.getElementById("split-status-text");
    var resultCard = document.getElementById("split-result-card");
    var resultText = document.getElementById("split-result-text");
    var downloadBtn = document.getElementById("split-download-btn");

    var currentFile = null;
    var pageCount = 0;
    var resultBlob = null;
    var resultName = "extraido.pdf";

    function reset() {
      currentFile = null;
      pageCount = 0;
      resultBlob = null;
      input.value = "";
      fileList.innerHTML = "";
      optionsBox.style.display = "none";
      actionRow.style.display = "none";
      resultCard.classList.remove("active");
      progressBar.classList.remove("active");
      progressFill.style.width = "0%";
      statusText.textContent = "";
      pageRangeInput.value = "";
    }

    function onFiles(files) {
      var file = files[0];
      if (!file || !(file.type === "application/pdf" || /\.pdf$/i.test(file.name)))
        return;
      currentFile = file;
      resultCard.classList.remove("active");
      fileList.innerHTML = "";
      statusText.textContent = "Leyendo el documento…";
      renderFileRow(fileList, file, reset);

      file
        .arrayBuffer()
        .then(function (buf) {
          return PDFDocument.load(buf);
        })
        .then(function (doc) {
          pageCount = doc.getPageCount();
          statusText.textContent = pageCount + " páginas detectadas.";
          optionsBox.style.display = "grid";
          actionRow.style.display = "flex";
        })
        .catch(function (err) {
          console.error(err);
          statusText.textContent = "No se pudo leer el PDF.";
        });
    }

    setupDropzone(dropzone, input, onFiles);
    resetBtn.addEventListener("click", reset);

    extractBtn.addEventListener("click", function () {
      if (!currentFile) return;
      extractBtn.disabled = true;
      progressBar.classList.add("active");
      progressFill.style.width = "20%";
      statusText.textContent = "Extrayendo páginas…";

      currentFile
        .arrayBuffer()
        .then(function (buf) {
          return PDFDocument.load(buf);
        })
        .then(function (srcDoc) {
          var indices = parsePageRange(pageRangeInput.value, pageCount);
          if (!indices.length) {
            throw new Error("Rango de páginas vacío o inválido.");
          }
          return PDFDocument.create().then(function (newDoc) {
            return newDoc
              .copyPages(srcDoc, indices)
              .then(function (pages) {
                pages.forEach(function (p) {
                  newDoc.addPage(p);
                });
                return newDoc.save();
              });
          });
        })
        .then(function (bytes) {
          resultBlob = new Blob([bytes], { type: "application/pdf" });
          resultName = currentFile.name.replace(/\.pdf$/i, "") + "-extraido.pdf";
          progressFill.style.width = "100%";
          statusText.textContent = "¡Listo!";
          resultText.textContent = "Tu PDF con las páginas extraídas está listo.";
          downloadBtn.textContent = "Descargar PDF";
          resultCard.classList.add("active");
          extractBtn.disabled = false;
        })
        .catch(function (err) {
          console.error(err);
          statusText.textContent = err.message || "No se pudo extraer las páginas.";
          extractBtn.disabled = false;
          progressBar.classList.remove("active");
        });
    });

    splitEachBtn.addEventListener("click", function () {
      if (!currentFile) return;
      splitEachBtn.disabled = true;
      progressBar.classList.add("active");
      progressFill.style.width = "10%";
      statusText.textContent = "Dividiendo en páginas individuales…";

      currentFile
        .arrayBuffer()
        .then(function (buf) {
          return PDFDocument.load(buf);
        })
        .then(function (srcDoc) {
          var zip = new JSZip();
          var total = srcDoc.getPageCount();
          var chain = Promise.resolve();
          for (var i = 0; i < total; i++) {
            (function (pageIndex) {
              chain = chain
                .then(function () {
                  return PDFDocument.create();
                })
                .then(function (newDoc) {
                  return newDoc
                    .copyPages(srcDoc, [pageIndex])
                    .then(function (pages) {
                      newDoc.addPage(pages[0]);
                      return newDoc.save();
                    });
                })
                .then(function (bytes) {
                  zip.file(
                    "pagina-" + String(pageIndex + 1).padStart(3, "0") + ".pdf",
                    bytes
                  );
                  progressFill.style.width =
                    Math.round(((pageIndex + 1) / total) * 90) + "%";
                });
            })(i);
          }
          return chain.then(function () {
            return zip.generateAsync({ type: "blob" });
          });
        })
        .then(function (zipBlob) {
          resultBlob = zipBlob;
          resultName = currentFile.name.replace(/\.pdf$/i, "") + "-paginas.zip";
          progressFill.style.width = "100%";
          statusText.textContent = "¡Listo!";
          resultText.textContent = "Tus páginas individuales están listas.";
          downloadBtn.textContent = "Descargar ZIP";
          resultCard.classList.add("active");
          splitEachBtn.disabled = false;
        })
        .catch(function (err) {
          console.error(err);
          statusText.textContent = "No se pudo dividir el PDF.";
          splitEachBtn.disabled = false;
          progressBar.classList.remove("active");
        });
    });

    downloadBtn.addEventListener("click", function () {
      if (!resultBlob) return;
      triggerDownload(resultBlob, resultName);
    });
  })();
})();
