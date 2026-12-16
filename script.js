let questions = [];
let currentIndex = 0;
let userAnswers = {};
let totalScore = 0;
let isAnswerSubmitted = false;
let correctCount = 0;

// Trạng thái nạp đề thi
let activeImportTab = 'docx';
let loadedDocxText = '';
let currentExamTitle = 'Ngân hàng mặc định (4 câu)';

document.addEventListener("DOMContentLoaded", () => {
  initNetworkStatusListener();
  registerServiceWorker();
  initExamData();
  setupModalEvents();
});

// 1. Kiểm tra trạng thái mạng
function initNetworkStatusListener() {
  const badge = document.getElementById("connection-badge");
  function updateStatus() {
    if (navigator.onLine) {
      badge.textContent = "Trực tuyến";
      badge.className = "badge-online";
    } else {
      badge.textContent = "Ngoại tuyến (Offline)";
      badge.className = "badge-offline";
    }
  }
  window.addEventListener("online", updateStatus);
  window.addEventListener("offline", updateStatus);
  updateStatus();
}

// 2. Đăng ký Service Worker
function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js")
      .then(reg => console.log("Service Worker đã sẵn sàng!", reg.scope))
      .catch(err => console.warn("Lỗi đăng ký Service Worker:", err));
  }
}

// 3. Khởi tạo dữ liệu câu hỏi (Kiểm tra localStorage trước, nếu không có thì tải từ questions.json)
async function initExamData() {
  const cachedCustom = localStorage.getItem("tin12_custom_exam");
  const cachedTitle = localStorage.getItem("tin12_custom_exam_title");

  if (cachedCustom) {
    try {
      questions = JSON.parse(cachedCustom);
      currentExamTitle = cachedTitle || `Đề thi đã nạp (${questions.length} câu)`;
      updateExamStatusBar(true);
      renderQuestion(currentIndex);
      return;
    } catch (e) {
      console.warn("Lỗi đọc đề thi từ localStorage, chuyển sang tải mặc định.", e);
    }
  }

  // Tải từ questions.json mặc định
  try {
    const res = await fetch("questions.json");
    if (!res.ok) throw new Error("Lỗi tải tệp questions.json");
    questions = await res.json();
    for (let i = questions.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [questions[i], questions[k]] = [questions[k], questions[i]]; }
    currentExamTitle = `Ngân hàng mặc định (${questions.length} câu)`;
    updateExamStatusBar(false);
    renderQuestion(currentIndex);
  } catch (err) {
    console.error(err);
    document.getElementById("question-text").textContent = 
      "Lỗi tải dữ liệu câu hỏi! Hãy chạy ứng dụng qua máy chủ web hoặc GitHub Pages.";
  }
}

function updateExamStatusBar(isCustom) {
  document.getElementById("exam-source-title").textContent = `Đề thi: ${currentExamTitle}`;
  const btnReset = document.getElementById("btn-reset-default");
  if (isCustom) {
    btnReset.classList.remove("hidden");
  } else {
    btnReset.classList.add("hidden");
  }
}

function resetToDefaultExam() {
  if (confirm("Bạn có muốn xóa đề thi đã nạp và quay lại ngân hàng câu hỏi mặc định không?")) {
    localStorage.removeItem("tin12_custom_exam");
    localStorage.removeItem("tin12_custom_exam_title");
    initExamData();
    restartQuiz();
  }
}

// 4. Hiển thị câu hỏi
function renderQuestion(index) {
  if (!questions || questions.length === 0) return;
  isAnswerSubmitted = false;
  const q = questions[index];
  const container = document.getElementById("options-container");
  const expBox = document.getElementById("explanation-box");
  const btnSubmit = document.getElementById("btn-submit");
  const btnNext = document.getElementById("btn-next");

  document.getElementById("progress-text").textContent = `Câu ${index + 1} / ${questions.length}`;
  document.getElementById("progress-bar-fill").style.width = `${((index + 1) / questions.length) * 100}%`;
  document.getElementById("question-topic").textContent = q.topic || "Tin học 12";
  document.getElementById("question-text").textContent = q.question;

  expBox.classList.add("hidden");
  btnSubmit.classList.remove("hidden");
  btnNext.classList.add("hidden");

  if (q.type === "true_false") {
    document.getElementById("question-type-badge").textContent = "Đúng / Sai";
    renderTrueFalseOptions(q, container, index);
  } else {
    document.getElementById("question-type-badge").textContent = "Trắc nghiệm";
    renderMultipleChoiceOptions(q, container, index);
  }
}

// 4a. Hiển thị dạng Trắc nghiệm 4 chọn 1
function renderMultipleChoiceOptions(q, container, qIndex) {
  container.innerHTML = "";
  q.options.forEach((optText, optIdx) => {
    const btn = document.createElement("button");
    btn.className = "btn-option";
    btn.innerHTML = `<b>${String.fromCharCode(65 + optIdx)}.</b> ${optText}`;
    if (userAnswers[qIndex] === optIdx) btn.classList.add("selected");

    btn.onclick = () => {
      if (isAnswerSubmitted) return;
      document.querySelectorAll(".btn-option").forEach(b => b.classList.remove("selected"));
      btn.classList.add("selected");
      userAnswers[qIndex] = optIdx;
    };
    container.appendChild(btn);
  });
}

// 4b. Hiển thị dạng Đúng / Sai
function renderTrueFalseOptions(q, container, qIndex) {
  container.innerHTML = "";
  const group = document.createElement("div");
  group.className = "tf-group";

  if (!userAnswers[qIndex]) userAnswers[qIndex] = [null, null, null, null];

  q.items.forEach((item, itemIdx) => {
    const card = document.createElement("div");
    card.className = "tf-item-card";

    const stmt = document.createElement("div");
    stmt.className = "tf-statement";
    stmt.innerHTML = `<b>${item.label})</b> ${item.statement}`;
    card.appendChild(stmt);

    const btnGroup = document.createElement("div");
    btnGroup.className = "tf-btn-group";

    const btnTrue = document.createElement("button");
    btnTrue.className = `btn-tf ${userAnswers[qIndex][itemIdx] === true ? 'active-true' : ''}`;
    btnTrue.textContent = "Đúng";
    btnTrue.onclick = () => {
      if (isAnswerSubmitted) return;
      userAnswers[qIndex][itemIdx] = true;
      btnTrue.classList.add("active-true");
      btnFalse.classList.remove("active-false");
    };

    const btnFalse = document.createElement("button");
    btnFalse.className = `btn-tf ${userAnswers[qIndex][itemIdx] === false ? 'active-false' : ''}`;
    btnFalse.textContent = "Sai";
    btnFalse.onclick = () => {
      if (isAnswerSubmitted) return;
      userAnswers[qIndex][itemIdx] = false;
      btnFalse.classList.add("active-false");
      btnTrue.classList.remove("active-true");
    };

    btnGroup.appendChild(btnTrue);
    btnGroup.appendChild(btnFalse);
    card.appendChild(btnGroup);
    group.appendChild(card);
  });

  container.appendChild(group);
}

// 5. Kiểm tra đáp án
function handleSubmitAnswer() {
  const q = questions[currentIndex];
  const userAns = userAnswers[currentIndex];

  if (q.type === "true_false") {
    if (!userAns || userAns.some(val => val === null)) {
      alert("Vui lòng trả lời đầy đủ [Đúng] hoặc [Sai] cho cả 4 ý a, b, c, d!");
      return;
    }
  } else {
    if (userAns === undefined || userAns === null) {
      alert("Vui lòng chọn một đáp án!");show
      return;
    }
  }

  isAnswerSubmitted = true;
  document.getElementById("btn-submit").classList.add("hidden");
  document.getElementById("btn-next").classList.remove("hidden");

  let earnedScore = (q.type === "true_false") ? gradeTrueFalse(q, userAns) : gradeMultipleChoice(q, userAns);
  totalScore += earnedScore;
  if (earnedScore === (q.type === "true_false" ? 1.0 : 0.25)) correctCount++;
  document.getElementById("current-score-text").textContent = `Điểm: ${totalScore.toFixed(2)}`;

  const expBox = document.getElementById("explanation-box");
  document.getElementById("explanation-text").textContent = q.explanation || "Không có giải thích thêm.";
  expBox.classList.remove("hidden");
}

function gradeMultipleChoice(q, userChoice) {
  const buttons = document.querySelectorAll(".btn-option");
  buttons.forEach((btn, idx) => {
    if (idx === q.answer) btn.classList.add("correct");
    else if (idx === userChoice) btn.classList.add("wrong");
  });
  return userChoice === q.answer ? 0.25 : 0;
}

// Thuật toán tính điểm bậc thang Đúng / Sai của Bộ GD&ĐT
function gradeTrueFalse(q, userChoices) {
  let correctCount = 0;
  const cards = document.querySelectorAll(".tf-item-card");

  q.items.forEach((item, idx) => {
    if (userChoices[idx] === item.answer) correctCount++;
    const buttons = cards[idx].querySelectorAll(".btn-tf");
    const [btnTrue, btnFalse] = buttons;

    if (item.answer === true) {
      btnTrue.classList.add("is-correct");
      if (userChoices[idx] === false) btnFalse.classList.add("is-wrong");
    } else {
      btnFalse.classList.add("is-correct");
      if (userChoices[idx] === true) btnTrue.classList.add("is-wrong");
    }
  });

  switch (correctCount) {
    case 1: return 0.1;
    case 2: return 0.25;
    case 3: return 0.5;
    case 4: return 1.0;
    default: return 0.0;
  }
}

function handleNextQuestion() {
  if (currentIndex < questions.length - 1) {
    currentIndex++;
    renderQuestion(currentIndex);
  } else {
    showFinalResults();
  }
}

function showFinalResults() {
  document.getElementById("quiz-card").classList.add("hidden");
  document.getElementById("quiz-footer").classList.add("hidden");
  document.getElementById("result-screen").classList.remove("hidden");

  const maxScore = questions.reduce((s, q) => s + (q.type === "true_false" ? 1.0 : 0.25), 0);
  const normalized = (totalScore / maxScore) * 10;
  document.getElementById("final-score").textContent = normalized.toFixed(1);
  document.getElementById("stat-percent").textContent = `${Math.round((totalScore / maxScore) * 100)}%`;
  document.getElementById("stat-total-q").textContent = questions.length;
  document.getElementById("result-evaluation").textContent += " Đúng hoàn toàn " + correctCount + "/" + questions.length + " câu.";
  let best = parseFloat(localStorage.getItem("tin12_best")) || 0;
  if (normalized > best) { best = normalized; localStorage.setItem("tin12_best", best.toFixed(1)); }
  document.getElementById("result-evaluation").textContent += " Điểm cao nhất: " + best.toFixed(1);
}

function restartQuiz() {
  currentIndex = 0;
  totalScore = 0;
  correctCount = 0;
  userAnswers = {};
  document.getElementById("current-score-text").textContent = "Điểm: 0.00";
  document.getElementById("result-screen").classList.add("hidden");
  document.getElementById("quiz-card").classList.remove("hidden");
  document.getElementById("quiz-footer").classList.remove("hidden");
  renderQuestion(currentIndex);
}

function restartWithShuffle() {
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  restartQuiz();
}

// ==========================================
// MÔ-ĐUN TỰ ĐỘNG NẠP ĐỀ THI TỪ WORD & VĂN BẢN
// ==========================================

function setupModalEvents() {
  document.getElementById("btn-open-import").onclick = openImportModal;
}

function openImportModal() {
  document.getElementById("import-modal").classList.remove("hidden");
  clearImportStatus();
}

function closeImportModal() {
  document.getElementById("import-modal").classList.add("hidden");
}

function switchImportTab(tab) {
  activeImportTab = tab;
  document.getElementById("tab-btn-docx").classList.toggle("active", tab === 'docx');
  document.getElementById("tab-btn-text").classList.toggle("active", tab === 'text');
  document.getElementById("tab-content-docx").classList.toggle("hidden", tab !== 'docx');
  document.getElementById("tab-content-text").classList.toggle("hidden", tab !== 'text');
  clearImportStatus();
}

function clearImportStatus() {
  const msgBox = document.getElementById("import-msg");
  msgBox.className = "import-msg hidden";
  msgBox.textContent = "";
}

// Xử lý đọc tệp Word .docx trực tiếp trên trình duyệt qua DecompressionStream
async function handleDocxFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;

  document.getElementById("docx-filename-text").textContent = file.name;
  document.getElementById("docx-filename-badge").classList.remove("hidden");

  try {
    const arrayBuffer = await file.arrayBuffer();
    const extractedXml = await extractDocxDocumentXml(arrayBuffer);
    if (!extractedXml) {
      throw new Error("Không tìm thấy nội dung văn bản (word/document.xml) trong tệp Word này.");
    }

    // Tách các đoạn văn bản từ thẻ <w:p> và <w:t>
    const paras = extractedXml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) || [];
    const lines = paras.map(p => {
      const texts = p.match(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g) || [];
      return texts.map(t => t.replace(/<[^>]+>/g, '')).join('');
    }).filter(line => line.trim().length > 0);

    loadedDocxText = lines.join('\n');
    showImportStatus(`Đã đọc thành công tệp "${file.name}" (${lines.length} dòng). Bấm "Phân tích & Bắt đầu làm bài" để nạp!`, 'success');
  } catch (err) {
    console.error(err);
    showImportStatus("Lỗi đọc tệp Word: " + err.message, 'error');
  }
}

// Hàm giải nén file docx nhị phân trong ZIP thuần JavaScript
async function extractDocxDocumentXml(arrayBuffer) {
  const buffer = new Uint8Array(arrayBuffer);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  let offset = 0;

  while (offset < buffer.byteLength - 30) {
    if (view.getUint32(offset, true) !== 0x04034b50) {
      offset++;
      continue;
    }

    const method = view.getUint16(offset + 8, true);
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);

    const nameBytes = buffer.subarray(offset + 30, offset + 30 + nameLen);
    const fileName = new TextDecoder().decode(nameBytes);

    const dataStart = offset + 30 + nameLen + extraLen;
    const dataEnd = dataStart + compSize;

    if (fileName === 'word/document.xml') {
      const compData = buffer.subarray(dataStart, dataEnd);
      if (method === 0) {
        return new TextDecoder().decode(compData);
      } else if (method === 8) {
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        writer.write(compData);
        writer.close();
        const reader = ds.readable.getReader();
        const chunks = [];
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
        }
        const totalLen = chunks.reduce((a, c) => a + c.length, 0);
        const merged = new Uint8Array(totalLen);
        let pos = 0;
        for (const c of chunks) {
          merged.set(c, pos);
          pos += c.length;
        }
        return new TextDecoder().decode(merged);
      }
    }
    offset = dataEnd;
  }
  return null;
}

// Bộ phân tích biểu thức chính quy (Regex Parser) nhận diện câu hỏi
function parseExamText(rawText) {
  const parsed = [];
  const text = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  
  // Phân tách từng khối câu hỏi theo mẫu: Câu 1:, Câu 2., 1.
  const questionBlocks = text.split(/(?=(?:^|\n)\s*(?:Câu\s*\d+[\s:.-]|\d+[\s:.-]))/i)
                             .map(b => b.trim())
                             .filter(b => b.length > 0);

  questionBlocks.forEach((block, qIdx) => {
    // Kiểm tra có phải câu hỏi Đúng / Sai không
    const isTrueFalse = /(?:^|\n)\s*[a-d]\s*[\).]/i.test(block) && 
                        /(?:đúng|sai|true|false)/i.test(block);

    // Bóc tách lời giải thích nếu có
    let explanation = '';
    const expMatch = block.match(/(?:Lời giải|Giải thích|HD|Hướng dẫn)[\s:.-]+([\s\S]*)$/i);
    if (expMatch) {
      explanation = expMatch[1].trim();
      block = block.substring(0, expMatch.index).trim();
    }

    if (isTrueFalse) {
      // 1. Phân tích câu hỏi Đúng / Sai
      const contextMatch = block.match(/^(?:Câu\s*\d+[\s:.-]|\d+[\s:.-])?\s*([\s\S]*?)(?=(?:\n\s*[a-d]\s*[\).]))/i);
      const questionText = contextMatch ? contextMatch[1].trim() : `Câu ${qIdx + 1}`;
      
      const items = [];
      const itemLabels = ['a', 'b', 'c', 'd'];
      
      let ansMap = {};
      const ansKeyMatch = block.match(/(?:Đáp án|Đ\/A|Key)[\s:.-]+([\s\S]*?)$/i);
      if (ansKeyMatch) {
        const keyStr = ansKeyMatch[1];
        const tfMatches = keyStr.matchAll(/([a-d])\s*[\s:=-]\s*([ĐđSstTfF]|Đúng|Sai|True|False)/gi);
        for (const m of tfMatches) {
          ansMap[m[1].toLowerCase()] = /^[đdt]/i.test(m[2]);
        }
        block = block.substring(0, ansKeyMatch.index).trim();
      }

      itemLabels.forEach(lbl => {
        const regex = new RegExp(`(?:^|\\n)\\s*${lbl}\\s*[\\).]\\s*([\\s\\S]*?)(?=(?:\\n\\s*[a-d]\\s*[\\).])|$)`, 'i');
        const match = block.match(regex);
        if (match) {
          let stmt = match[1].trim();
          let isAnsTrue = true;
          const inlineTag = stmt.match(/[\(\[]\s*(Đúng|Sai|True|False|Đ|S)\s*[\)\]]\s*$/i);
          if (inlineTag) {
            isAnsTrue = /^(Đúng|True|Đ)$/i.test(inlineTag[1]);
            stmt = stmt.substring(0, inlineTag.index).trim();
          } else if (ansMap[lbl] !== undefined) {
            isAnsTrue = ansMap[lbl];
          }
          items.push({ label: lbl, statement: stmt, answer: isAnsTrue });
        }
      });

      if (items.length > 0) {
        parsed.push({
          id: qIdx + 1,
          type: 'true_false',
          topic: 'Tin học 12',
          question: questionText || `Câu ${qIdx + 1}`,
          items: items,
          explanation: explanation || 'Không có giải thích chi tiết.'
        });
      }
    } else {
      // 2. Phân tích câu hỏi trắc nghiệm 4 lựa chọn
      let correctIdx = 0;
      const ansMatch = block.match(/(?:Đáp án|Đ\/A|Chọn|Key)[\s:.-]+([A-D])/i);
      if (ansMatch) {
        correctIdx = ansMatch[1].toUpperCase().charCodeAt(0) - 65;
        block = block.substring(0, ansMatch.index).trim();
      }

      const qTextMatch = block.match(/^(?:Câu\s*\d+[\s:.-]|\d+[\s:.-])?\s*([\s\S]*?)(?=(?:(?:\n|\s{2,})[A-D][\s:.-]))/i);
      const questionText = qTextMatch ? qTextMatch[1].trim() : '';

      const options = [];
      const optLabels = ['A', 'B', 'C', 'D'];
      optLabels.forEach((lbl, idx) => {
        const nextLabels = optLabels.slice(idx + 1).join('');
        const optRegex = new RegExp(`(?:^|\\n|\\s{2,})${lbl}[\\s:.-]+([\\s\\S]*?)(?=(?:(?:\\n|\\s{2,})[${nextLabels}][\\s:.-])|$)`, 'i');
        const match = block.match(optRegex);
        if (match) {
          options.push(match[1].trim());
        }
      });

      if (options.length >= 2) {
        parsed.push({
          id: qIdx + 1,
          type: 'multiple_choice',
          topic: 'Tin học 12',
          question: questionText || block.split('\n')[0],
          options: options,
          answer: correctIdx < options.length ? correctIdx : 0,
          explanation: explanation || 'Không có giải thích chi tiết.'
        });
      }
    }
  });

  return parsed;
}

// Thực thi nạp câu hỏi vào ứng dụng và lưu vào localStorage
function executeImport() {
  let textToParse = '';
  let title = '';

  if (activeImportTab === 'docx') {
    textToParse = loadedDocxText;
    const fn = document.getElementById("docx-filename-text").textContent;
    title = fn ? `Tệp Word "${fn}"` : 'Tệp Word đã nạp';
  } else {
    textToParse = document.getElementById("paste-text-input").value;
    title = 'Văn bản sao chép';
  }

  if (!textToParse || textToParse.trim().length === 0) {
    showImportStatus("Chưa có nội dung đề thi để phân tích! Vui lòng chọn tệp .docx hoặc dán văn bản.", 'error');
    return;
  }

  const parsedQuestions = parseExamText(textToParse);
  if (parsedQuestions.length === 0) {
    showImportStatus("Không tìm thấy câu hỏi hợp lệ! Hãy kiểm tra xem đề thi đã ghi đúng cú pháp 'Câu 1:', 'A.', 'B.', 'Đáp án: ...' chưa.", 'error');
    return;
  }

  // Cập nhật câu hỏi và lưu vào bộ nhớ máy trạm localStorage
  questions = parsedQuestions;
  currentExamTitle = `${title} (${questions.length} câu)`;
  localStorage.setItem("tin12_custom_exam", JSON.stringify(questions));
  localStorage.setItem("tin12_custom_exam_title", currentExamTitle);

  showImportStatus(`Đã nạp thành công ${questions.length} câu hỏi! Đang khởi động bài thi...`, 'success');

  setTimeout(() => {
    closeImportModal();
    updateExamStatusBar(true);
    restartQuiz();
  }, 900);
}

function showImportStatus(text, type) {
  const msgBox = document.getElementById("import-msg");
  msgBox.textContent = text;
  msgBox.className = `import-msg ${type}`;
}
