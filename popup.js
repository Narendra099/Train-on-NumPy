const scoreValue = document.getElementById("score-value");
const selectedTagLabel = document.getElementById("selected-tag-label");
const textModeBtn = document.getElementById("text-mode-btn");
const voiceModeBtn = document.getElementById("voice-mode-btn");
const modeButtons = [textModeBtn, voiceModeBtn];
const arrayDisplay = document.getElementById("array-display");
const questionTitle = document.getElementById("question-title");
const questionNote = document.getElementById("question-note");
const answerLabel = document.getElementById("answer-label");
const shapeInput = document.getElementById("shape-input");
const answerHelp = document.getElementById("answer-help");
const inlineFeedback = document.getElementById("inline-feedback");
const submitBtn = document.getElementById("submit-btn");
const newArrayBtn = document.getElementById("new-array-btn");
const hintBtn = document.getElementById("hint-btn");
const hintStatus = document.getElementById("hint-status");
const hintPanel = document.getElementById("hint-panel");
const voicePanel = document.getElementById("voice-panel");
const voiceListenBtn = document.getElementById("voice-listen-btn");
const voiceStatus = document.getElementById("voice-status");
const resultModal = document.getElementById("result-modal");
const resultTitle = document.getElementById("result-title");
const resultMessage = document.getElementById("result-message");
const actualAnswer = document.getElementById("actual-answer");
const resultPoints = document.getElementById("result-points");
const toggleReasonBtn = document.getElementById("toggle-reason-btn");
const reasonBox = document.getElementById("reason-box");
const closeModalBtn = document.getElementById("close-modal-btn");
const nextRoundBtn = document.getElementById("next-round-btn");
const tagButtons = Array.from(document.querySelectorAll(".tag-btn"));

const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition || null;

const TAGS = {
  shape: { label: "shape", category: "Metrics" },
  ndim: { label: "ndim", category: "Metrics" },
  size: { label: "size", category: "Metrics" },
  dtype: { label: "dtype", category: "Metrics" },
  itemsize: { label: "itemsize", category: "Metrics" },
  nbytes: { label: "nbytes", category: "Metrics" },
  strides: { label: "strides", category: "Metrics" },
  length: { label: "len(arr)", category: "Metrics" },
  min: { label: "min", category: "Summaries" },
  max: { label: "max", category: "Summaries" },
  sum: { label: "sum", category: "Summaries" },
  mean: { label: "mean", category: "Summaries" },
  std: { label: "std", category: "Summaries" },
  var: { label: "var", category: "Summaries" },
  transpose: { label: "arr.T", category: "Indexing / Structure" },
  reshape: { label: "reshape", category: "Indexing / Structure" },
  flatten: { label: "flatten", category: "Indexing / Structure" },
  squeeze: { label: "squeeze", category: "Indexing / Structure" }
};

const SMALL_NUMBER_WORDS = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19
};

const TENS_NUMBER_WORDS = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90
};

const DIGIT_WORDS = {
  zero: "0",
  oh: "0",
  one: "1",
  two: "2",
  to: "2",
  too: "2",
  three: "3",
  four: "4",
  for: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9"
};

const state = {
  score: 0,
  selectedTag: "shape",
  currentChallenge: null,
  inputMode: "text",
  recognitionSupported: Boolean(SpeechRecognitionAPI),
  recognition: null,
  isListening: false,
  pendingVoiceStatus: null,
  keepListening: false,
  restartTimerId: null,
  voiceCommittedAnswer: "",
  voiceInterimAnswer: ""
};

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomChoice(values) {
  return values[randomInt(0, values.length - 1)];
}

function product(values) {
  return values.reduce((total, value) => total * value, 1);
}

function sumValues(values) {
  return values.reduce((total, value) => total + value, 0);
}

function pickShape(options = {}) {
  const {
    minDims = 1,
    maxDims = 3,
    minSize = 2,
    maxSize = 4,
    allowOnes = false,
    forceOneAxis = false
  } = options;
  const dims = randomInt(minDims, maxDims);
  const smallest = allowOnes ? 1 : minSize;
  const shape = Array.from({ length: dims }, () => randomInt(smallest, maxSize));

  if (forceOneAxis && !shape.includes(1)) {
    shape[randomInt(0, shape.length - 1)] = 1;
  }

  if (forceOneAxis && !shape.some((value) => value > 1)) {
    const replacementIndex = shape.length > 1 ? 1 : 0;
    shape[replacementIndex] = randomInt(2, maxSize);
  }

  return shape;
}

function pickNumberProfile(mode = "int") {
  if (mode === "float") {
    return {
      dtype: "float64",
      itemsize: 8,
      generateValue: () => Number((Math.random() * 8 + 1.1).toFixed(1))
    };
  }

  if (mode === "mixed") {
    return Math.random() < 0.5 ? pickNumberProfile("int") : pickNumberProfile("float");
  }

  return {
    dtype: "int32",
    itemsize: 4,
    generateValue: () => randomInt(0, 9)
  };
}

function generateArray(shape, generateValue, depth = 0) {
  if (depth === shape.length - 1) {
    return Array.from({ length: shape[depth] }, () => generateValue());
  }

  return Array.from({ length: shape[depth] }, () => generateArray(shape, generateValue, depth + 1));
}

function flattenArray(value) {
  if (!Array.isArray(value)) {
    return [value];
  }

  return value.flatMap((item) => flattenArray(item));
}

function formatScalar(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function indentBlock(text, spaces) {
  return text.replace(/\n/g, `\n${" ".repeat(spaces)}`);
}

function formatNumpyBody(value) {
  if (!Array.isArray(value)) {
    return formatScalar(value);
  }

  const containsNestedArrays = value.some(Array.isArray);

  if (!containsNestedArrays) {
    return `[${value.map(formatScalar).join(", ")}]`;
  }

  const childHasNestedArrays = value.some(
    (item) => Array.isArray(item) && item.some(Array.isArray)
  );
  const separator = childHasNestedArrays ? ",\n\n " : ",\n ";
  const items = value.map((item) => indentBlock(formatNumpyBody(item), 1));
  return `[${items.join(separator)}]`;
}

function formatNumpyArray(value) {
  return `array(${formatNumpyBody(value)})`;
}

function formatTuple(values) {
  if (values.length === 0) {
    return "()";
  }

  return values.length === 1 ? `(${values[0]},)` : `(${values.join(", ")})`;
}

function formatAnswerNumber(value, decimals = null) {
  if (decimals === null) {
    return Number.isInteger(value) ? String(value) : String(value);
  }

  return Number(value).toFixed(decimals);
}

function computeStrides(shape, itemsize) {
  const strides = Array.from({ length: shape.length }, () => itemsize);

  for (let index = shape.length - 2; index >= 0; index -= 1) {
    strides[index] = strides[index + 1] * shape[index + 1];
  }

  return strides;
}

function buildSample(options = {}) {
  const {
    shapeOptions = {},
    profileMode = "int"
  } = options;
  const shape = pickShape(shapeOptions);
  const profile = pickNumberProfile(profileMode);
  const array = generateArray(shape, profile.generateValue);
  const flat = flattenArray(array);

  return {
    shape,
    array,
    flat,
    dtype: profile.dtype,
    itemsize: profile.itemsize,
    ndim: shape.length,
    size: flat.length,
    nbytes: flat.length * profile.itemsize,
    strides: computeStrides(shape, profile.itemsize),
    lengthValue: shape[0],
    displayText: formatNumpyArray(array)
  };
}

function parseIntegerWordSequence(tokens, startIndex) {
  let index = startIndex;
  let total = 0;
  let current = 0;
  let sawNumber = false;

  while (index < tokens.length) {
    const token = tokens[index];

    if (token === "and") {
      index += 1;
      continue;
    }

    if (Object.hasOwn(SMALL_NUMBER_WORDS, token)) {
      current += SMALL_NUMBER_WORDS[token];
      sawNumber = true;
      index += 1;
      continue;
    }

    if (Object.hasOwn(TENS_NUMBER_WORDS, token)) {
      current += TENS_NUMBER_WORDS[token];
      sawNumber = true;
      index += 1;
      continue;
    }

    if (/^\d+$/.test(token)) {
      current += Number(token);
      sawNumber = true;
      index += 1;
      continue;
    }

    if (token === "hundred") {
      current = (current || 1) * 100;
      sawNumber = true;
      index += 1;
      continue;
    }

    if (token === "thousand") {
      total += (current || 1) * 1000;
      current = 0;
      sawNumber = true;
      index += 1;
      continue;
    }

    break;
  }

  if (!sawNumber) {
    return null;
  }

  return {
    value: String(total + current),
    nextIndex: index
  };
}

function parseSpokenNumber(tokens, startIndex) {
  let index = startIndex;
  let sign = "";

  if (tokens[index] === "minus" || tokens[index] === "negative") {
    sign = "-";
    index += 1;
  }

  const integerResult = parseIntegerWordSequence(tokens, index);

  if (!integerResult) {
    return null;
  }

  index = integerResult.nextIndex;
  let value = integerResult.value;

  if (tokens[index] === "point" || tokens[index] === "dot" || tokens[index] === "decimal") {
    index += 1;
    let decimalDigits = "";

    while (index < tokens.length) {
      const token = tokens[index];

      if (Object.hasOwn(DIGIT_WORDS, token)) {
        decimalDigits += DIGIT_WORDS[token];
        index += 1;
        continue;
      }

      if (/^\d$/.test(token)) {
        decimalDigits += token;
        index += 1;
        continue;
      }

      break;
    }

    if (decimalDigits) {
      value = `${value}.${decimalDigits}`;
    }
  }

  return {
    value: `${sign}${value}`,
    nextIndex: index
  };
}

function normalizeSpeechTokens(text) {
  return text
    .toLowerCase()
    .replace(/\bn\s*p\b/g, " np ")
    .replace(/\bnumpy\b/g, " np ")
    .replace(/\bopen(?:ing)? parenthesis\b/g, " ( ")
    .replace(/\bleft parenthesis\b/g, " ( ")
    .replace(/\bclose(?:ing)? parenthesis\b/g, " ) ")
    .replace(/\bright parenthesis\b/g, " ) ")
    .replace(/\bopen bracket\b/g, " [ ")
    .replace(/\bclose bracket\b/g, " ] ")
    .replace(/\bcomma\b/g, " , ")
    .replace(/\bcolon\b/g, " : ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

function joinNormalizedPieces(parts) {
  return parts
    .join(" ")
    .replace(/\s+([,\)\]\.:])/g, "$1")
    .replace(/([\(\[])\s+/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/np\s*\.\s*/g, "np.")
    .trim();
}

function normalizeUserAnswerInput(rawValue) {
  const trimmed = rawValue.trim();

  if (!trimmed) {
    return "";
  }

  const tokens = normalizeSpeechTokens(trimmed);
  const parts = [];

  for (let index = 0; index < tokens.length; ) {
    const token = tokens[index];

    if (token === "np" && (tokens[index + 1] === "int" || tokens[index + 1] === "float")) {
      const numberResult = parseSpokenNumber(tokens, index + 2);

      if (numberResult) {
        parts.push(`np.${tokens[index + 1]}${numberResult.value}`);
        index = numberResult.nextIndex;
        continue;
      }
    }

    if (token === "int" || token === "float") {
      const numberResult = parseSpokenNumber(tokens, index + 1);

      if (numberResult) {
        parts.push(`${token}${numberResult.value}`);
        index = numberResult.nextIndex;
        continue;
      }
    }

    if (token === "(" || token === ")" || token === "[" || token === "]" || token === "," || token === ":") {
      parts.push(token);
      index += 1;
      continue;
    }

    const numberResult = parseSpokenNumber(tokens, index);

    if (numberResult) {
      parts.push(numberResult.value);
      index = numberResult.nextIndex;
      continue;
    }

    parts.push(token);
    index += 1;
  }

  return joinNormalizedPieces(parts);
}

function parseShapeInput(rawValue) {
  const cleaned = normalizeUserAnswerInput(rawValue);

  if (!cleaned) {
    return { error: "Please enter an answer before submitting." };
  }

  const normalized = cleaned
    .replace(/^\(/, "")
    .replace(/\)$/, "")
    .replace(/^\[/, "")
    .replace(/\]$/, "")
    .trim();

  if (!normalized) {
    return { error: "The shape is empty. Try something like (2, 3)." };
  }

  const parts = normalized
    .split(/[,\s]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return { error: "Use comma-separated dimension sizes like (2, 3)." };
  }

  const parsed = [];

  for (const part of parts) {
    if (!/^\d+$/.test(part)) {
      return { error: "Shape answers only accept whole numbers separated by commas." };
    }

    parsed.push(Number(part));
  }

  return { value: parsed };
}

function normalizeAnswerText(value) {
  return normalizeUserAnswerInput(value)
    .toLowerCase()
    .replace(/np(?=int|float)/g, "np.")
    .replace(/\s+/g, "");
}

function arraysMatch(left, right) {
  if (left.length !== right.length) {
    return false;
  }

  return left.every((value, index) => value === right[index]);
}

function roundToTwo(value) {
  return Number(value.toFixed(2));
}

function buildShapeReason(shape) {
  if (shape.length === 1) {
    return `The array has one axis with ${shape[0]} elements, so the shape is ${formatTuple(shape)}.`;
  }

  const fragments = [
    "Count the items from the outside in.",
    `The outer level has ${shape[0]} block${shape[0] === 1 ? "" : "s"}.`
  ];

  for (let index = 1; index < shape.length; index += 1) {
    fragments.push(`Each block at the next level has ${shape[index]} item${shape[index] === 1 ? "" : "s"}.`);
  }

  fragments.push(`Those dimension sizes combine to ${formatTuple(shape)}.`);
  return fragments.join(" ");
}

function shapeValidator(expectedShape) {
  return (userInput) => {
    const parsed = parseShapeInput(userInput);

    if (parsed.error) {
      return { error: parsed.error };
    }

    return { isCorrect: arraysMatch(parsed.value, expectedShape) };
  };
}

function numberValidator(expectedValue, decimals = null) {
  return (userInput) => {
    const cleaned = normalizeUserAnswerInput(userInput);

    if (!cleaned) {
      return { error: "Please enter a numeric answer before submitting." };
    }

    const value = Number(cleaned);

    if (Number.isNaN(value)) {
      return { error: "This question expects a number." };
    }

    if (decimals === null) {
      return { isCorrect: value === expectedValue };
    }

    return { isCorrect: Math.abs(value - expectedValue) <= 0.01 };
  };
}

function textValidator(expectedValues) {
  const normalizedExpectedValues = expectedValues.map((value) => normalizeAnswerText(value));

  return (userInput) => {
    const cleaned = normalizeAnswerText(userInput);

    if (!cleaned) {
      return { error: "Please enter an answer before submitting." };
    }

    return { isCorrect: normalizedExpectedValues.includes(cleaned) };
  };
}

function reshapeValidator(isValid, expectedShape) {
  return (userInput) => {
    const cleaned = normalizeAnswerText(userInput);

    if (!cleaned) {
      return { error: "Enter a target shape or type invalid." };
    }

    if (cleaned === "invalid") {
      return { isCorrect: !isValid };
    }

    const parsed = parseShapeInput(userInput);

    if (parsed.error) {
      return { error: "Enter a tuple-like shape such as (2, 6), or type invalid." };
    }

    return { isCorrect: isValid && arraysMatch(parsed.value, expectedShape) };
  };
}

function getFactorShapes(total) {
  const seen = new Set();
  const results = [];

  const addShape = (shape) => {
    const key = shape.join("x");

    if (!seen.has(key)) {
      seen.add(key);
      results.push(shape);
    }
  };

  addShape([total]);

  for (let first = 1; first <= total; first += 1) {
    if (total % first !== 0) {
      continue;
    }

    addShape([first, total / first]);

    for (let second = 1; second <= total / first; second += 1) {
      if ((total / first) % second !== 0) {
        continue;
      }

      addShape([first, second, total / (first * second)]);
    }
  }

  return results;
}

function transposeShape(shape) {
  return [...shape].reverse();
}

function squeezeShape(shape) {
  return shape.filter((value) => value !== 1);
}

function baseChallenge(config) {
  return {
    ...config,
    hintPenalty: 0,
    isResolved: false
  };
}

function buildChallenge(tag) {
  switch (tag) {
    case "shape": {
      const sample = buildSample();
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is the shape of <code>arr</code>?",
        note: "Read the nested structure from the outermost list to the innermost list.",
        answerLabel: "Shape guess",
        placeholder: "Examples: (2, 3) or (4,)",
        help: "Use NumPy tuple format like (2, 3) or (4,).",
        hint: "Count how many items appear at each nesting level from outside to inside.",
        reason: buildShapeReason(sample.shape),
        answerDisplay: formatTuple(sample.shape),
        validate: shapeValidator(sample.shape)
      });
    }

    case "ndim": {
      const sample = buildSample();
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.ndim</code>?",
        note: "The number of dimensions equals the number of axes in the array.",
        answerLabel: "Dimension count",
        placeholder: "Example: 2",
        help: "Enter a whole number.",
        hint: `Find the shape first. The number of values inside the shape tuple is ${sample.ndim}.`,
        reason: `The array shape is ${formatTuple(sample.shape)}, which has ${sample.ndim} axes.`,
        answerDisplay: String(sample.ndim),
        validate: numberValidator(sample.ndim)
      });
    }

    case "size": {
      const sample = buildSample();
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.size</code>?",
        note: "Multiply the dimensions together to get the total number of elements.",
        answerLabel: "Total elements",
        placeholder: "Example: 24",
        help: "Enter a whole number.",
        hint: `The shape is ${formatTuple(sample.shape)}. Multiply its dimension sizes together.`,
        reason: `${formatTuple(sample.shape)} means ${sample.shape.join(" x ")} = ${sample.size} total elements.`,
        answerDisplay: String(sample.size),
        validate: numberValidator(sample.size)
      });
    }

    case "dtype": {
      const sample = buildSample({ profileMode: "mixed" });
      const usesFloat = sample.dtype === "float64";
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.dtype</code>?",
        note: "This trainer uses only int32 for whole numbers and float64 for decimal-valued arrays.",
        answerLabel: "Dtype answer",
        placeholder: "Example: int32",
        help: "Accepted: int32, np.int32, float64, or np.float64.",
        hint: usesFloat
          ? "The array contains decimal values, so its dtype is the floating-point option."
          : "The array contains only whole numbers, so its dtype is the integer option.",
        reason: usesFloat
          ? "The array has decimal values, so this trainer maps it to float64."
          : "The array has only whole numbers, so this trainer maps it to int32.",
        answerDisplay: sample.dtype,
        validate: textValidator([sample.dtype, `np.${sample.dtype}`])
      });
    }

    case "itemsize": {
      const sample = buildSample({ profileMode: "mixed" });
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.itemsize</code> in bytes?",
        note: "In this trainer, whole-number arrays use int32 and decimal arrays use float64.",
        answerLabel: "Bytes per element",
        placeholder: "Example: 4",
        help: "Enter a whole number in bytes.",
        hint: "Use the dtype rule: int32 uses 4 bytes and float64 uses 8 bytes.",
        reason: `${sample.dtype} stores each element in ${sample.itemsize} byte${sample.itemsize === 1 ? "" : "s"}.`,
        answerDisplay: String(sample.itemsize),
        validate: numberValidator(sample.itemsize)
      });
    }

    case "nbytes": {
      const sample = buildSample({ profileMode: "mixed" });
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.nbytes</code>?",
        note: "Compute total elements first, then multiply by the bytes used per element.",
        answerLabel: "Total bytes",
        placeholder: "Example: 48",
        help: "Enter a whole number in bytes.",
        hint: `This array has ${sample.size} elements, and ${sample.dtype} uses ${sample.itemsize} bytes per element.`,
        reason: `nbytes = size x itemsize = ${sample.size} x ${sample.itemsize} = ${sample.nbytes}.`,
        answerDisplay: String(sample.nbytes),
        validate: numberValidator(sample.nbytes)
      });
    }

    case "strides": {
      const sample = buildSample({ profileMode: "mixed" });
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.strides</code>?",
        note: "Assume a regular C-contiguous array. Give the answer as a tuple of bytes.",
        answerLabel: "Stride tuple",
        placeholder: "Example: (24, 8)",
        help: "Use tuple format like (24, 8) or (8,).",
        hint: `Start with itemsize ${sample.itemsize} on the last axis, then multiply by dimensions to the right.`,
        reason: `For shape ${formatTuple(sample.shape)} with itemsize ${sample.itemsize}, the C-order strides are ${formatTuple(sample.strides)}.`,
        answerDisplay: formatTuple(sample.strides),
        validate: shapeValidator(sample.strides)
      });
    }

    case "length": {
      const sample = buildSample();
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What does <code>len(arr)</code> return?",
        note: "For NumPy arrays, len(arr) returns the size of the first axis.",
        answerLabel: "len(arr)",
        placeholder: "Example: 3",
        help: "Enter a whole number.",
        hint: `Look at the outermost list. It contains ${sample.lengthValue} top-level item${sample.lengthValue === 1 ? "" : "s"}.`,
        reason: `The first axis has length ${sample.lengthValue}, so len(arr) returns ${sample.lengthValue}.`,
        answerDisplay: String(sample.lengthValue),
        validate: numberValidator(sample.lengthValue)
      });
    }

    case "min": {
      const sample = buildSample();
      const answer = Math.min(...sample.flat);
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.min()</code>?",
        note: "Scan every value in the array and identify the smallest one.",
        answerLabel: "Minimum value",
        placeholder: "Example: 0",
        help: "Enter a number.",
        hint: "Look for the smallest value anywhere in the nested array.",
        reason: `Among all values, the smallest one is ${answer}.`,
        answerDisplay: String(answer),
        validate: numberValidator(answer)
      });
    }

    case "max": {
      const sample = buildSample();
      const answer = Math.max(...sample.flat);
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.max()</code>?",
        note: "Scan every value in the array and identify the largest one.",
        answerLabel: "Maximum value",
        placeholder: "Example: 9",
        help: "Enter a number.",
        hint: "Look for the largest value anywhere in the nested array.",
        reason: `Among all values, the largest one is ${answer}.`,
        answerDisplay: String(answer),
        validate: numberValidator(answer)
      });
    }

    case "sum": {
      const sample = buildSample();
      const answer = sumValues(sample.flat);
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.sum()</code>?",
        note: "Add every value in the array.",
        answerLabel: "Sum of values",
        placeholder: "Example: 37",
        help: "Enter a number.",
        hint: `There are ${sample.size} elements. Add them all together carefully.`,
        reason: `Adding all ${sample.size} values gives ${answer}.`,
        answerDisplay: String(answer),
        validate: numberValidator(answer)
      });
    }

    case "mean": {
      const sample = buildSample();
      const total = sumValues(sample.flat);
      const answer = roundToTwo(total / sample.size);
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.mean()</code>?",
        note: "Round your answer to 2 decimals.",
        answerLabel: "Mean value",
        placeholder: "Example: 4.25",
        help: "Enter a number rounded to 2 decimals.",
        hint: `Mean = sum / size. This array has ${sample.size} elements.`,
        reason: `The sum is ${total}. Dividing by ${sample.size} gives ${formatAnswerNumber(answer, 2)}.`,
        answerDisplay: formatAnswerNumber(answer, 2),
        validate: numberValidator(answer, 2)
      });
    }

    case "std": {
      const sample = buildSample();
      const mean = sumValues(sample.flat) / sample.size;
      const variance = sample.flat.reduce((total, value) => total + (value - mean) ** 2, 0) / sample.size;
      const answer = roundToTwo(Math.sqrt(variance));
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.std()</code>?",
        note: "Use NumPy's default population standard deviation and round to 2 decimals.",
        answerLabel: "Standard deviation",
        placeholder: "Example: 2.31",
        help: "Enter a number rounded to 2 decimals.",
        hint: "Find the mean first, then use the population standard deviation formula.",
        reason: `Using the population formula on all ${sample.size} elements gives ${formatAnswerNumber(answer, 2)}.`,
        answerDisplay: formatAnswerNumber(answer, 2),
        validate: numberValidator(answer, 2)
      });
    }

    case "var": {
      const sample = buildSample();
      const mean = sumValues(sample.flat) / sample.size;
      const variance = sample.flat.reduce((total, value) => total + (value - mean) ** 2, 0) / sample.size;
      const answer = roundToTwo(variance);
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is <code>arr.var()</code>?",
        note: "Use NumPy's default population variance and round to 2 decimals.",
        answerLabel: "Variance",
        placeholder: "Example: 5.67",
        help: "Enter a number rounded to 2 decimals.",
        hint: "Variance is the average of squared distances from the mean.",
        reason: `Using the population variance formula on all ${sample.size} elements gives ${formatAnswerNumber(answer, 2)}.`,
        answerDisplay: formatAnswerNumber(answer, 2),
        validate: numberValidator(answer, 2)
      });
    }

    case "transpose": {
      const sample = buildSample({ shapeOptions: { minDims: 2, maxDims: 3 } });
      const answer = transposeShape(sample.shape);
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is the shape of <code>arr.T</code>?",
        note: "For this trainer, .T reverses the axis order of the array.",
        answerLabel: "Transposed shape",
        placeholder: "Example: (4, 3, 2)",
        help: "Use tuple format like (3, 2) or (4, 3, 2).",
        hint: `Reverse the shape ${formatTuple(sample.shape)} to get the transposed shape.`,
        reason: `Transposing reverses the axis order, so ${formatTuple(sample.shape)} becomes ${formatTuple(answer)}.`,
        answerDisplay: formatTuple(answer),
        validate: shapeValidator(answer)
      });
    }

    case "reshape": {
      const sample = buildSample({ shapeOptions: { minDims: 2, maxDims: 3 } });
      const factorShapes = getFactorShapes(sample.size).filter(
        (shape) => !arraysMatch(shape, sample.shape)
      );
      const shouldBeValid = Math.random() < 0.7 && factorShapes.length > 0;
      const targetShape = shouldBeValid
        ? randomChoice(factorShapes)
        : [sample.size + randomInt(1, 3)];
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: `If you call <code>arr.reshape${formatTuple(targetShape)}</code>, what happens?`,
        note: "Enter the resulting shape if it is valid, or type invalid if the reshape cannot work.",
        answerLabel: "Result of reshape",
        placeholder: shouldBeValid ? formatTuple(targetShape) : "invalid",
        help: "Accepted answers: a tuple-like shape, or the word invalid.",
        hint: `Original size is ${sample.size}. The target reshape needs ${product(targetShape)} elements.`,
        reason: shouldBeValid
          ? `The original array has ${sample.size} elements, and ${formatTuple(targetShape)} also needs ${sample.size}. The reshape is valid.`
          : `The original array has ${sample.size} elements, but ${formatTuple(targetShape)} needs ${product(targetShape)}. The reshape is invalid.`,
        answerDisplay: shouldBeValid ? formatTuple(targetShape) : "invalid",
        validate: reshapeValidator(shouldBeValid, targetShape)
      });
    }

    case "flatten": {
      const sample = buildSample({ shapeOptions: { minDims: 2, maxDims: 3 } });
      const answer = [sample.size];
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is the shape of <code>arr.flatten()</code>?",
        note: "Flattening collapses every element into a one-dimensional array.",
        answerLabel: "Flattened shape",
        placeholder: "Example: (12,)",
        help: "Use tuple format like (12,).",
        hint: `Flatten keeps all ${sample.size} elements but puts them on one axis.`,
        reason: `Flattening turns the array into a 1D vector with ${sample.size} elements, so the shape is ${formatTuple(answer)}.`,
        answerDisplay: formatTuple(answer),
        validate: shapeValidator(answer)
      });
    }

    case "squeeze": {
      const sample = buildSample({
        shapeOptions: { minDims: 2, maxDims: 4, allowOnes: true, forceOneAxis: true }
      });
      const answer = squeezeShape(sample.shape);
      return baseChallenge({
        tag,
        displayText: sample.displayText,
        question: "What is the shape of <code>arr.squeeze()</code>?",
        note: "Squeeze removes every axis whose size is 1.",
        answerLabel: "Squeezed shape",
        placeholder: "Example: (3, 4)",
        help: "Use tuple format like (3, 4) or (5,).",
        hint: `Start from ${formatTuple(sample.shape)} and remove each dimension whose size is 1.`,
        reason: `Removing the size-1 axes from ${formatTuple(sample.shape)} leaves ${formatTuple(answer)}.`,
        answerDisplay: formatTuple(answer),
        validate: shapeValidator(answer)
      });
    }

    default:
      return buildChallenge("shape");
  }
}

function setVoiceStatus(message, tone = "normal") {
  voiceStatus.textContent = message;
  voiceStatus.classList.toggle("is-live", tone === "live");
  voiceStatus.classList.toggle("is-error", tone === "error");
}

function syncVoiceButtonState() {
  voiceListenBtn.textContent = state.keepListening || state.isListening
    ? "Stop Listening"
    : "Start Listening";
}

function clearVoiceRestartTimer() {
  if (state.restartTimerId) {
    window.clearTimeout(state.restartTimerId);
    state.restartTimerId = null;
  }
}

function scheduleVoiceRestart(message = "Still listening. Say your answer or say submit answer when you are ready.") {
  if (
    !state.keepListening ||
    state.inputMode !== "voice" ||
    state.currentChallenge?.isResolved
  ) {
    return;
  }

  clearVoiceRestartTimer();
  setVoiceStatus(message, "live");
  syncVoiceButtonState();

  state.restartTimerId = window.setTimeout(() => {
    state.restartTimerId = null;

    if (
      state.keepListening &&
      state.inputMode === "voice" &&
      !state.isListening &&
      !state.currentChallenge?.isResolved
    ) {
      startVoiceRecognition();
    }
  }, 500);
}

function startVoiceRecognition() {
  if (!state.recognitionSupported || !state.recognition || state.isListening) {
    return;
  }

  clearVoiceRestartTimer();

  try {
    state.recognition.start();
  } catch (error) {
    if (state.keepListening) {
      scheduleVoiceRestart("Reconnecting microphone...");
      return;
    }

    setVoiceStatus("Voice input could not start. You can try again or use text mode.", "error");
  }
}

function ensureRecognition() {
  if (!state.recognitionSupported || state.recognition) {
    return;
  }

  state.recognition = new SpeechRecognitionAPI();
  state.recognition.lang = "en-US";
  state.recognition.continuous = true;
  state.recognition.interimResults = true;
  state.recognition.maxAlternatives = 3;

  state.recognition.addEventListener("start", () => {
    state.isListening = true;
    syncVoiceButtonState();
    setVoiceStatus("Listening for your answer...", "live");
  });

  state.recognition.addEventListener("result", (event) => {
    let interimAnswer = "";
    let shouldSubmit = false;

    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      const transcript = result[0].transcript;
      const parsed = extractVoiceCommand(transcript);

      if (result.isFinal) {
        if (parsed.answerText) {
          state.voiceCommittedAnswer = mergeAnswerValue(
            state.voiceCommittedAnswer,
            parsed.answerText
          );
        }

        if (parsed.shouldSubmit) {
          shouldSubmit = true;
        }

        continue;
      }

      interimAnswer = mergeAnswerValue(interimAnswer, parsed.answerText);
    }

    state.voiceInterimAnswer = interimAnswer;
    syncVoiceInputField();

    if (shouldSubmit) {
      state.voiceInterimAnswer = "";
      syncVoiceInputField();
      submitGuess();
      return;
    }

    if (shapeInput.value.trim()) {
      setVoiceStatus("Answer captured in the input box. Keep speaking or say submit answer.", "live");
    }
  });

  state.recognition.addEventListener("error", (event) => {
    state.isListening = false;
    state.voiceInterimAnswer = "";
    syncVoiceInputField();
    syncVoiceButtonState();

    if (event.error === "aborted") {
      if (state.keepListening) {
        scheduleVoiceRestart("Reconnecting microphone...");
      }

      return;
    }

    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      state.keepListening = false;
      state.pendingVoiceStatus = null;
      clearVoiceRestartTimer();
      syncVoiceButtonState();
      setVoiceStatus("Microphone permission was blocked. You can keep using text mode.", "error");
      return;
    }

    if (event.error === "no-speech") {
      scheduleVoiceRestart();
      return;
    }

    if (state.keepListening) {
      scheduleVoiceRestart("Voice input paused. Reconnecting...");
      return;
    }

    state.keepListening = false;
    state.pendingVoiceStatus = null;
    setVoiceStatus("Voice input ran into an error. You can try again or use text mode.", "error");
  });

  state.recognition.addEventListener("end", () => {
    state.isListening = false;
    state.voiceInterimAnswer = "";
    syncVoiceInputField();
    syncVoiceButtonState();

    if (state.inputMode !== "voice") {
      state.pendingVoiceStatus = null;
      state.keepListening = false;
      clearVoiceRestartTimer();
      return;
    }

    if (state.keepListening && !state.currentChallenge?.isResolved) {
      const pending = state.pendingVoiceStatus?.message;
      state.pendingVoiceStatus = null;
      scheduleVoiceRestart(pending || "Still listening. Say your answer or say submit answer when you are ready.");
      return;
    }

    const pending = state.pendingVoiceStatus;
    state.pendingVoiceStatus = null;

    if (pending) {
      setVoiceStatus(pending.message, pending.tone);
      return;
    }

    if (state.currentChallenge?.isResolved) {
      setVoiceStatus("This round is finished. Click Try Again for a new one.");
      return;
    }

    setVoiceStatus("Voice input stopped. You can start listening again.");
  });
}

function stopVoiceRecognition(message = "Voice input stopped.", tone = "normal") {
  if (!state.recognitionSupported) {
    return;
  }

  state.keepListening = false;
  clearVoiceRestartTimer();

  if (!state.isListening) {
    if (state.inputMode === "voice") {
      syncVoiceButtonState();
      setVoiceStatus(message, tone);
    }

    return;
  }

  state.pendingVoiceStatus = { message, tone };
  state.recognition.stop();
}

function renderScore() {
  scoreValue.textContent = String(state.score);
}

function renderTagSelection() {
  const tagConfig = TAGS[state.selectedTag];
  selectedTagLabel.textContent = `Selected: ${tagConfig.label}`;

  tagButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.tag === state.selectedTag);
  });
}

function renderInputMode() {
  const isVoiceMode = state.inputMode === "voice";

  modeButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.mode === state.inputMode);
  });

  voicePanel.classList.toggle("hidden", !isVoiceMode);

  if (!isVoiceMode) {
    stopVoiceRecognition("Voice mode is off.");
    return;
  }

  if (!state.recognitionSupported) {
    voiceListenBtn.disabled = true;
    setVoiceStatus("Voice mode is not supported in this browser. Use Chrome or Edge for speech input.", "error");
    return;
  }

  voiceListenBtn.disabled = Boolean(state.currentChallenge?.isResolved);
  syncVoiceButtonState();

  if (!state.keepListening && !state.isListening) {
    setVoiceStatus("Voice mode is ready. Say your answer, then say submit answer.");
  }
}

function clearInlineFeedback() {
  inlineFeedback.textContent = "";
  inlineFeedback.classList.add("hidden");
}

function showInlineFeedback(message) {
  inlineFeedback.textContent = message;
  inlineFeedback.classList.remove("hidden");
}

function resetHintUI() {
  hintPanel.textContent = "";
  hintPanel.classList.add("hidden");
  hintStatus.textContent = "Hint unused";
  hintBtn.disabled = false;
}

function hideModal() {
  resultModal.classList.add("hidden");
}

function renderChallenge() {
  const challenge = state.currentChallenge;

  renderTagSelection();
  questionTitle.innerHTML = challenge.question;
  questionNote.textContent = challenge.note;
  arrayDisplay.textContent = challenge.displayText;
  answerLabel.textContent = challenge.answerLabel;
  shapeInput.placeholder = challenge.placeholder;
  answerHelp.textContent = challenge.help;
  resetVoiceDraft();
  shapeInput.value = "";
  submitBtn.disabled = false;
  arrayDisplay.scrollTop = 0;
  clearInlineFeedback();
  resetHintUI();
  hideModal();
  renderInputMode();
  shapeInput.focus();
}

function loadChallenge() {
  stopVoiceRecognition("Voice input reset for the new question.");
  state.currentChallenge = buildChallenge(state.selectedTag);
  renderChallenge();
}

function adjustScore(amount) {
  state.score += amount;
  renderScore();
}

function buildRoundPointsMessage(challenge, earnedPoints) {
  const totalChange = earnedPoints + challenge.hintPenalty;

  if (totalChange === 0 && challenge.hintPenalty === 0) {
    return "Round change: 0 points.";
  }

  if (challenge.hintPenalty < 0 && earnedPoints > 0) {
    return `Round change: ${totalChange > 0 ? "+" : ""}${totalChange} points (+${earnedPoints} correct, ${challenge.hintPenalty} hint).`;
  }

  if (challenge.hintPenalty < 0 && earnedPoints === 0) {
    return `Round change: ${challenge.hintPenalty} point${challenge.hintPenalty === -1 ? "" : "s"} from hint use.`;
  }

  return `Round change: +${earnedPoints} points.`;
}

function finishRound(isCorrect, challenge, earnedPoints) {
  challenge.isResolved = true;
  submitBtn.disabled = true;
  hintBtn.disabled = true;
  state.voiceInterimAnswer = "";
  stopVoiceRecognition("Voice input stopped for this round.");
  showModal(isCorrect, challenge, earnedPoints);
  renderInputMode();
}

function showModal(isCorrect, challenge, earnedPoints) {
  resultTitle.textContent = isCorrect ? "Correct" : "Wrong";
  resultMessage.textContent = isCorrect
    ? "Nice work. That answer is correct."
    : "That answer is not correct.";
  resultMessage.style.color = isCorrect ? "#0f766e" : "#b42318";
  actualAnswer.textContent = `Actual answer: ${challenge.answerDisplay}`;
  resultPoints.textContent = buildRoundPointsMessage(challenge, earnedPoints);
  reasonBox.textContent = challenge.reason;
  reasonBox.classList.add("hidden");
  toggleReasonBtn.textContent = "Show Reason";
  resultModal.classList.remove("hidden");
}

function useHint() {
  const challenge = state.currentChallenge;

  if (!challenge || challenge.isResolved || challenge.hintPenalty < 0) {
    return;
  }

  challenge.hintPenalty = -1;
  hintPanel.textContent = challenge.hint;
  hintPanel.classList.remove("hidden");
  hintStatus.textContent = "Hint used (-1)";
  hintBtn.disabled = true;
  adjustScore(-1);
}

function submitGuess() {
  clearInlineFeedback();

  const challenge = state.currentChallenge;

  if (!challenge || challenge.isResolved) {
    showInlineFeedback("This round is already finished. Click Try Again for a new question.");
    return;
  }

  const preparedAnswer = normalizeUserAnswerInput(shapeInput.value);

  if (state.inputMode === "voice" && preparedAnswer) {
    shapeInput.value = preparedAnswer;
  }

  const result = challenge.validate(preparedAnswer || shapeInput.value);

  if (result.error) {
    showInlineFeedback(result.error);
    return;
  }

  const earnedPoints = result.isCorrect ? 5 : 0;

  if (earnedPoints > 0) {
    adjustScore(earnedPoints);
  }

  finishRound(result.isCorrect, challenge, earnedPoints);
}

function setInputMode(mode) {
  state.inputMode = mode;
  renderInputMode();
}

function mergeAnswerValue(existingValue, addition) {
  if (!addition) {
    return existingValue;
  }

  if (!existingValue) {
    return addition;
  }

  return `${existingValue} ${addition}`.replace(/\s+/g, " ").trim();
}

function syncVoiceInputField() {
  if (state.inputMode !== "voice") {
    return;
  }

  shapeInput.value = mergeAnswerValue(
    state.voiceCommittedAnswer,
    state.voiceInterimAnswer
  );
}

function resetVoiceDraft(value = "") {
  state.voiceCommittedAnswer = value.trim();
  state.voiceInterimAnswer = "";
}

function extractVoiceCommand(transcript) {
  const lowerTranscript = transcript.toLowerCase();
  const shouldSubmit = /\bsubmit\s+answer\b/.test(lowerTranscript);
  const answerText = normalizeUserAnswerInput(
    lowerTranscript.replace(/\bsubmit\s+answer\b/g, " ").trim()
  );

  return { answerText, shouldSubmit };
}

function toggleVoiceListening() {
  if (!state.recognitionSupported) {
    setVoiceStatus("Voice mode is not supported in this browser. Use Chrome or Edge for speech input.", "error");
    return;
  }

  if (state.currentChallenge?.isResolved) {
    setVoiceStatus("This round is finished. Click Try Again for a new question.", "error");
    return;
  }

  ensureRecognition();

  if (state.keepListening || state.isListening) {
    stopVoiceRecognition("Voice input stopped.");
    return;
  }

  resetVoiceDraft(shapeInput.value);
  syncVoiceInputField();
  state.keepListening = true;
  syncVoiceButtonState();
  setVoiceStatus("Listening for your answer...", "live");
  startVoiceRecognition();
}

tagButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.selectedTag = button.dataset.tag;
    loadChallenge();
  });
});

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setInputMode(button.dataset.mode);
  });
});

submitBtn.addEventListener("click", submitGuess);
newArrayBtn.addEventListener("click", loadChallenge);
hintBtn.addEventListener("click", useHint);
voiceListenBtn.addEventListener("click", toggleVoiceListening);
closeModalBtn.addEventListener("click", hideModal);
nextRoundBtn.addEventListener("click", loadChallenge);

toggleReasonBtn.addEventListener("click", () => {
  const isHidden = reasonBox.classList.contains("hidden");
  reasonBox.classList.toggle("hidden", !isHidden);
  toggleReasonBtn.textContent = isHidden ? "Hide Reason" : "Show Reason";
});

shapeInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    submitGuess();
  }
});

resultModal.addEventListener("click", (event) => {
  if (event.target === resultModal) {
    hideModal();
  }
});

renderScore();
loadChallenge();
