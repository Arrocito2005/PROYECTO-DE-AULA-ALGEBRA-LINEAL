const sampleDefaults = [
  { humidity: 65, weight: 2, time: 18 },
  { humidity: 72, weight: 3, time: 14 },
  { humidity: 80, weight: 4, time: 10 }
];

const matrixPreset = [
  [1.6, 0.7, 0.4, 65],
  [0.4, 1.5, 0.3, 72],
  [0.3, 0.4, 1.6, 80]
];

const sliders = {
  humidity: document.getElementById("humiditySlider"),
  weight: document.getElementById("weightSlider"),
  time: document.getElementById("timeSlider"),
  rain: document.getElementById("rainSlider")
};

const sampleBody = document.getElementById("samplesBody");
const matrixGrid = document.getElementById("matrixGrid");
const stepsContainer = document.getElementById("stepsContainer");
const statusPanel = document.querySelector(".status-panel");

const sampleInputs = [];
const matrixInputs = [];

function formatNumber(value) {
  if (!Number.isFinite(value)) {
    return "0.00";
  }

  return Math.abs(value) >= 100 ? value.toFixed(1) : value.toFixed(2);
}

function roundCell(value) {
  return Math.abs(value) < 1e-10 ? 0 : Number(value.toFixed(4));
}

function createSamplesTable() {
  sampleDefaults.forEach((row, index) => {
    const tr = document.createElement("tr");
    const labelCell = document.createElement("td");
    labelCell.textContent = `Muestra ${index + 1}`;
    tr.appendChild(labelCell);

    ["humidity", "weight", "time"].forEach((key) => {
      const td = document.createElement("td");
      const input = document.createElement("input");
      input.type = "number";
      input.step = key === "weight" ? "0.1" : "1";
      input.value = row[key];
      input.addEventListener("input", updateStatusMetrics);
      td.appendChild(input);
      tr.appendChild(td);
      sampleInputs.push(input);
    });

    sampleBody.appendChild(tr);
  });
}

function createMatrixGrid() {
  const labels = [
    "a1", "b1", "c1", "H",
    "a2", "b2", "c2", "P",
    "a3", "b3", "c3", "T"
  ];

  labels.forEach((label, index) => {
    const cell = document.createElement("div");
    cell.className = "matrix-cell";
    cell.dataset.label = label;

    const input = document.createElement("input");
    input.type = "number";
    input.step = "0.1";
    const row = Math.floor(index / 4);
    const col = index % 4;
    input.value = matrixPreset[row][col];
    cell.appendChild(input);
    matrixGrid.appendChild(cell);
    matrixInputs.push(input);
  });
}

function getCurrentSamples() {
  const rows = [];
  for (let i = 0; i < sampleInputs.length; i += 3) {
    rows.push({
      humidity: Number(sampleInputs[i].value),
      weight: Number(sampleInputs[i + 1].value),
      time: Number(sampleInputs[i + 2].value)
    });
  }
  return rows;
}

function getCurrentMatrix() {
  const matrix = [];
  for (let i = 0; i < matrixInputs.length; i += 4) {
    matrix.push([
      Number(matrixInputs[i].value),
      Number(matrixInputs[i + 1].value),
      Number(matrixInputs[i + 2].value),
      Number(matrixInputs[i + 3].value)
    ]);
  }
  return matrix;
}

function updateSliderLabels() {
  document.getElementById("humidityValue").textContent = sliders.humidity.value;
  document.getElementById("weightValue").textContent = Number(sliders.weight.value).toFixed(1);
  document.getElementById("timeValue").textContent = sliders.time.value;
  document.getElementById("rainValue").textContent = sliders.rain.value;
}

function describeBand(value, limits, labels) {
  if (value <= limits[0]) return labels[0];
  if (value <= limits[1]) return labels[1];
  return labels[2];
}

function updatePredictions() {
  const humidity = Number(sliders.humidity.value);
  const weight = Number(sliders.weight.value);
  const time = Number(sliders.time.value);
  const rain = Number(sliders.rain.value);

  const resistance = 100 - humidity * 0.55 - rain * 0.25 + time * 0.7 - weight * 2.2;
  const pressure = humidity * 0.45 + rain * 0.5 + weight * 4 - time * 0.25;
  const compaction = 65 + weight * 4 - humidity * 0.22 - rain * 0.16;

  document.getElementById("predictedResistance").textContent =
    describeBand(resistance, [38, 60], ["Baja", "Media", "Alta"]);
  document.getElementById("predictedPressure").textContent =
    describeBand(pressure, [42, 68], ["Baja", "Moderada", "Alta"]);
  document.getElementById("predictedCompaction").textContent =
    describeBand(compaction, [45, 67], ["Débil", "Aceptable", "Firme"]);
}

function updateStatusMetrics() {
  const samples = getCurrentSamples();
  const avgHumidity = samples.reduce((sum, row) => sum + row.humidity, 0) / samples.length;
  const avgWeight = samples.reduce((sum, row) => sum + row.weight, 0) / samples.length;
  const avgTime = samples.reduce((sum, row) => sum + row.time, 0) / samples.length;

  document.getElementById("metricHumidity").textContent = `${Math.round(avgHumidity)}%`;
  document.getElementById("metricWeight").textContent = `${avgWeight.toFixed(1)} kg`;
  document.getElementById("metricTime").textContent = `${Math.round(avgTime)} s`;
}

function loadMatrix(matrix) {
  matrix.flat().forEach((value, index) => {
    matrixInputs[index].value = value;
  });
}

function buildSuggestedMatrixFromSamples() {
  const [row1, row2, row3] = getCurrentSamples();
  const suggested = [
    [1.6, 0.7, 0.4, row1.humidity],
    [0.4, 1.5, 0.3, row2.humidity],
    [0.3, 0.4, 1.6, row3.humidity]
  ];

  loadMatrix(suggested);
  solveAndRender();
}

function setSamples(samples) {
  samples.forEach((row, rowIndex) => {
    const offset = rowIndex * 3;
    sampleInputs[offset].value = row.humidity;
    sampleInputs[offset + 1].value = row.weight;
    sampleInputs[offset + 2].value = row.time;
  });
  updateStatusMetrics();
}

function gaussianElimination(inputMatrix) {
  const matrix = inputMatrix.map((row) => row.slice());
  const steps = [{ title: "Matriz inicial", matrix: matrix.map((row) => row.map(roundCell)) }];
  const size = 3;

  for (let pivot = 0; pivot < size; pivot += 1) {
    let maxRow = pivot;
    for (let row = pivot + 1; row < size; row += 1) {
      if (Math.abs(matrix[row][pivot]) > Math.abs(matrix[maxRow][pivot])) {
        maxRow = row;
      }
    }

    if (Math.abs(matrix[maxRow][pivot]) < 1e-10) {
      throw new Error("La matriz no tiene una solución única. Ajusta los coeficientes del sistema.");
    }

    if (maxRow !== pivot) {
      [matrix[pivot], matrix[maxRow]] = [matrix[maxRow], matrix[pivot]];
      steps.push({
        title: `Intercambio F${pivot + 1} ↔ F${maxRow + 1}`,
        matrix: matrix.map((row) => row.map(roundCell))
      });
    }

    const pivotValue = matrix[pivot][pivot];
    for (let col = pivot; col < size + 1; col += 1) {
      matrix[pivot][col] /= pivotValue;
    }

    steps.push({
      title: `Normalización de F${pivot + 1}`,
      matrix: matrix.map((row) => row.map(roundCell))
    });

    for (let row = pivot + 1; row < size; row += 1) {
      const factor = matrix[row][pivot];
      for (let col = pivot; col < size + 1; col += 1) {
        matrix[row][col] -= factor * matrix[pivot][col];
      }

      steps.push({
        title: `Eliminación en F${row + 1} usando F${pivot + 1}`,
        matrix: matrix.map((line) => line.map(roundCell))
      });
    }
  }

  const solution = Array(size).fill(0);
  for (let row = size - 1; row >= 0; row -= 1) {
    let value = matrix[row][size];
    for (let col = row + 1; col < size; col += 1) {
      value -= matrix[row][col] * solution[col];
    }
    solution[row] = value / matrix[row][row];
  }

  return { solution, steps };
}

function classifyRisk(solution) {
  const [x, y, z] = solution;
  const humidity = Number(sliders.humidity.value);
  const rain = Number(sliders.rain.value);
  const score = (y * 1.15) + (humidity * 0.18) + (rain * 0.12) - (x * 0.85) - (z * 0.35);

  if (score < 20) {
    return {
      level: "green",
      title: "Alerta verde",
      banner: "Terreno estable",
      text: "La resistencia interna domina sobre la presión del agua y el modelo permanece en equilibrio."
    };
  }

  if (score < 38) {
    return {
      level: "yellow",
      title: "Alerta amarilla",
      banner: "Riesgo medio",
      text: "La estabilidad es intermedia. Se recomienda monitoreo continuo del modelo físico."
    };
  }

  return {
    level: "red",
    title: "Alerta roja",
    banner: "Riesgo alto",
    text: "La presión del agua y la saturación superan el margen seguro. En la maqueta se activaría LED y buzzer."
  };
}

function renderSteps(steps) {
  stepsContainer.innerHTML = "";

  steps.forEach((step, index) => {
    const card = document.createElement("article");
    card.className = "step-card";
    card.innerHTML = `<h3>Paso ${index + 1}. ${step.title}</h3>`;

    const matrixWrap = document.createElement("div");
    matrixWrap.className = "step-matrix";

    step.matrix.forEach((row) => {
      const rowEl = document.createElement("div");
      rowEl.className = "step-row";
      rowEl.textContent = `[ ${row.map((value) => formatNumber(value)).join("   ")} ]`;
      matrixWrap.appendChild(rowEl);
    });

    card.appendChild(matrixWrap);
    stepsContainer.appendChild(card);
  });
}

function renderResults(solution, risk) {
  document.getElementById("resultX").textContent = formatNumber(solution[0]);
  document.getElementById("resultY").textContent = formatNumber(solution[1]);
  document.getElementById("resultZ").textContent = formatNumber(solution[2]);

  document.getElementById("alertTitle").textContent = risk.banner;
  document.getElementById("alertExplanation").textContent = risk.text;
  document.getElementById("bannerLabel").textContent = risk.title;
  document.getElementById("bannerText").textContent = risk.text;

  statusPanel.classList.remove("green", "yellow", "red");
  statusPanel.classList.add(risk.level);
  document.getElementById("riskBanner").className = `risk-banner ${risk.level}`;
}

function solveAndRender() {
  try {
    const { solution, steps } = gaussianElimination(getCurrentMatrix());
    const risk = classifyRisk(solution);
    renderResults(solution, risk);
    renderSteps(steps);
  } catch (error) {
    stepsContainer.innerHTML = `
      <article class="step-card">
        <h3>Sin solución válida</h3>
        <p>${error.message}</p>
      </article>
    `;
  }
}

function loadPdfPreset() {
  setSamples(sampleDefaults);
  loadMatrix(matrixPreset);
  sliders.humidity.value = 72;
  sliders.weight.value = 3;
  sliders.time.value = 14;
  sliders.rain.value = 55;
  updateSliderLabels();
  updatePredictions();
  updateStatusMetrics();
  solveAndRender();
}

function runStormScenario() {
  sliders.humidity.value = 90;
  sliders.weight.value = 5.5;
  sliders.time.value = 8;
  sliders.rain.value = 92;
  updateSliderLabels();
  updatePredictions();

  setSamples([
    { humidity: 82, weight: 4.2, time: 12 },
    { humidity: 88, weight: 5.1, time: 9 },
    { humidity: 94, weight: 6, time: 7 }
  ]);

  loadMatrix([
    [1.4, 0.4, 0.2, 40],
    [0.2, 1.1, 0.1, 92],
    [0.1, 0.2, 1.3, 24]
  ]);

  solveAndRender();
}

function fillCurrentReadingIntoRowOne() {
  sampleInputs[0].value = sliders.humidity.value;
  sampleInputs[1].value = sliders.weight.value;
  sampleInputs[2].value = sliders.time.value;
  updateStatusMetrics();
}

sliders.humidity.addEventListener("input", () => {
  updateSliderLabels();
  updatePredictions();
});
sliders.weight.addEventListener("input", () => {
  updateSliderLabels();
  updatePredictions();
});
sliders.time.addEventListener("input", () => {
  updateSliderLabels();
  updatePredictions();
});
sliders.rain.addEventListener("input", () => {
  updateSliderLabels();
  updatePredictions();
});

document.getElementById("solveButton").addEventListener("click", solveAndRender);
document.getElementById("loadPdfPreset").addEventListener("click", loadPdfPreset);
document.getElementById("stormScenario").addEventListener("click", runStormScenario);
document.getElementById("fillCurrentSample").addEventListener("click", fillCurrentReadingIntoRowOne);
document.getElementById("buildSuggestedMatrix").addEventListener("click", buildSuggestedMatrixFromSamples);
document.getElementById("resetMatrix").addEventListener("click", () => {
  loadMatrix(matrixPreset);
  solveAndRender();
});

createSamplesTable();
createMatrixGrid();
loadPdfPreset();
