// Navigation
 function navigateTo(page) {
    // Update active page
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(page).classList.add('active');
    
    // Update active nav link
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.dataset.page === page) {
            link.classList.add('active');
        }
    });
    
    // Close mobile menu
    const navLinks = document.getElementById('navLinks');
    navLinks.classList.remove('active');
    
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMobileMenu() {
    const navLinks = document.getElementById('navLinks');
    const menuIcon = document.getElementById('menuIcon');
    navLinks.classList.toggle('active');
    
    if (navLinks.classList.contains('active')) {
        menuIcon.classList.remove('fa-bars');
        menuIcon.classList.add('fa-times');
    } else {
        menuIcon.classList.remove('fa-times');
        menuIcon.classList.add('fa-bars');
    }
}

// Generate stars for hero section
function generateStars() {
    const starsContainer = document.getElementById('stars');
    const starCount = 50;
    
    for (let i = 0; i < starCount; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        star.style.width = Math.random() * 3 + 1 + 'px';
        star.style.height = star.style.width;
        star.style.top = Math.random() * 100 + '%';
        star.style.left = Math.random() * 100 + '%';
        star.style.animationDelay = Math.random() * 3 + 's';
        star.style.animationDuration = Math.random() * 3 + 2 + 's';
        starsContainer.appendChild(star);
    }
}

// Profile Builder
let currentStep = 1;
const totalSteps = 4;
let skills = [];
let uploadedProofs = [];
let pendingGenericProofType = '';
// Persistence keys
const STORAGE_KEYS = {
    UPLOADED_PROOFS: 'unemployment_uploaded_proofs_v1',
    HR_CHAT: 'unemployment_hr_chat_v1',
    TRAINING: 'unemployment_training_v1',
    INTERVIEW_HISTORY: 'unemployment_interview_history_v1',
    DEGREE_KEY: 'unemployment_selected_degree_v1'
};

// Selected degree (normalized value like 'bsc','mba','btech', etc.)
let userDegree = '';

// Degree -> job keyword mapping (used to boost/reorder jobs shown)
const DEGREE_KEYWORDS_MAP = {
    btech: ['engineer','developer','backend','frontend','fullstack','devops','software','node','java','c++','c#'],
    mtech: ['engineer','research','ml','cloud','devops','backend','python','c++'],
    bsc: ['data','analyst','analyst','scientist','python','sql','research','data analyst','analytics'],
    bcom: ['business','analyst','finance','account','accounts','business analyst'],
    mba: ['product','manager','management','business','strategy','product manager'],
    ba: ['designer','content','writer','ui','ux','frontend','business'],
    msc: ['research','data','analytics','science','ml','python']
};

// Degree -> recommended course IDs mapping (course ids from `courses` array)
const DEGREE_TO_COURSES = {
    btech: ['c105','c103','c101'],
    mtech: ['c104','c103','c105'],
    bsc: ['c102','c104','c101'],
    bcom: ['c102','c107'],
    mba: ['c107','c105'],
    ba: ['c101','c108'],
    msc: ['c104','c102']
};

// Human-friendly degree labels
const DEGREE_LABELS = {
    btech: 'B.E / B.Tech',
    mtech: 'M.E / M.Tech',
    bsc: 'BSc',
    bcom: 'BCom',
    mba: 'MBA',
    ba: 'BA',
    msc: 'MSc',
    other: 'Other'
};

function saveSelectedDegree() {
    try { localStorage.setItem(STORAGE_KEYS.DEGREE_KEY, userDegree || ''); } catch (e) {}
}

function loadSelectedDegree() {
    try { userDegree = localStorage.getItem(STORAGE_KEYS.DEGREE_KEY) || ''; } catch (e) { userDegree = ''; }
}

function jobMatchesDegree(job, degree) {
    if (!degree || !job) return false;
    const deg = String(degree || '').toLowerCase();

    // If job explicitly specifies acceptedDegrees, prefer that authoritative list
    try {
        if (Array.isArray(job.acceptedDegrees) && job.acceptedDegrees.length) {
            return job.acceptedDegrees.map(d => String(d).toLowerCase()).includes(deg);
        }
    } catch (e) { /* ignore and fall back to heuristic */ }

    // Fallback heuristic: keyword matching
    const keywords = DEGREE_KEYWORDS_MAP[deg] || [];
    const hay = `${job.title} ${job.description} ${job.skills ? job.skills.join(' ') : ''} ${job.company || ''}`.toLowerCase();
    return keywords.some(k => hay.includes(k));
}

// Inject degree selector into Profile -> Step 2 (Education) if present and wire persistence
function ensureProfileDegreeUI() {
    try {
        const step2 = document.getElementById('step2');
        if (!step2) return;
        if (document.getElementById('profileDegreeSelect')) return; // already injected

        const wrapper = document.createElement('div');
        wrapper.className = 'form-group';
        wrapper.innerHTML = `
            <label>Highest Degree</label>
            <select id="profileDegreeSelect">
                <option value="">Select degree (optional)</option>
                <option value="btech">B.E / B.Tech</option>
                <option value="mtech">M.E / M.Tech</option>
                <option value="bsc">BSc</option>
                <option value="bcom">BCom</option>
                <option value="mba">MBA</option>
                <option value="ba">BA</option>
                <option value="msc">MSc</option>
                <option value="other">Other</option>
            </select>
        `;

        // insert near the top of step2 content
        step2.insertBefore(wrapper, step2.firstChild);

        const sel = document.getElementById('profileDegreeSelect');
        if (sel) {
            // set initial value from loaded state
            if (userDegree) sel.value = userDegree;
            sel.addEventListener('change', (e) => {
                userDegree = (e.target.value || '').trim();
                saveSelectedDegree();
                // refresh training recommendations and job ordering
                try { renderTrainingPage(); } catch (err) {}
                try { filterAndSortJobs(); } catch (err) {}
            });
        }
    } catch (e) { /* ignore */ }
}

// Logout / clear app data helpers
function clearAppLocalData(fullClear = false) {
    // Revoke any blob/object URLs from uploadedProofs
    try {
        if (Array.isArray(uploadedProofs)) {
            uploadedProofs.forEach(p => {
                if (p && p.link && typeof p.link === 'string' && p.link.startsWith('blob:')) {
                    try { URL.revokeObjectURL(p.link); } catch (e) {}
                }
            });
        }
    } catch (e) {}

    // Remove known app-specific keys
    try {
        Object.keys(localStorage).forEach(k => {
            if (k.startsWith('unemployment_')) localStorage.removeItem(k);
        });
        // Optionally clear everything if requested
        if (fullClear) localStorage.clear();
        // clear sessionStorage as well
        try { sessionStorage.clear(); } catch (e) {}
    } catch (e) {}
}

function logoutUser() {
    const ok = confirm('Log out and remove all local application data from this device? This will clear your profile, uploaded proofs, chat and training state.');
    if (!ok) return;

    // Clear in-memory state
    clearAppLocalData(false);
    uploadedProofs = [];
    skills = [];
    savedJobs = [];
    hrChatHistory = {};
    trainingState = { enrollments: {}, assessments: {} };

    // Close any open modals or viewers gracefully
    try { closeProofViewer(); } catch (e) {}
    try { closeHRChat(); } catch (e) {}
    try { closeJobApplicationModal(); } catch (e) {}
    try { closeCourseDetails(); } catch (e) {}
    try { closeInterviewModal(); } catch (e) {}

    // Re-render pages so UI reflects logged-out/cleared state
    try { renderSkills(); } catch (e) {}
    try { renderUploadedProofs(); } catch (e) {}
    try { renderJobs(); } catch (e) {}
    try { updateSavedJobsCount(); } catch (e) {}
    try { renderTrainingPage(); } catch (e) {}
    try { renderHRPage(); } catch (e) {}

    alert('You have been logged out and local data removed. The page will now reload to finish cleanup.');
    // Reload to ensure a clean JS state
    location.reload();
}

// HR chat history: { jobId: [ { from: 'user'|'hr', text: '...', ts: 12345 }, ... ] }
let hrChatHistory = {};
// Interview history & analytics
// interviewHistory: [{ ts, mode, avg, results: [{question,answer,score,matches,words,feedback}], skillsCovered: [] }, ... ]
let interviewHistory = [];

function saveInterviewHistory() {
    try {
        localStorage.setItem(STORAGE_KEYS.INTERVIEW_HISTORY, JSON.stringify(interviewHistory));
    } catch (e) { console.warn('Could not save interview history', e); }
}

function loadInterviewHistory() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.INTERVIEW_HISTORY);
        if (!raw) return;
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) interviewHistory = arr;
    } catch (e) { console.warn('Could not load interview history', e); }
}

function generatePersonalizedQuestions(skillsList = [], count = 5) {
    const questions = [];
    const uniq = Array.from(new Set((skillsList || []).map(s => String(s).trim()).filter(Boolean)));
    // Create skill-based questions first
    for (let i = 0; i < Math.min(uniq.length, count); i++) {
        const sk = uniq[i];
        questions.push({ text: `Explain ${sk} and describe a project where you used ${sk}.`, keywords: [sk, 'project', 'used', 'experience'] });
    }
    // Fill with general industry-standard questions
    const generic = [
        { text: 'Tell me about yourself and your most relevant project.', keywords: ['project', 'built', 'led'] },
        { text: 'Why do you want this role and what makes you a good fit?', keywords: ['fit', 'role', 'skills', 'team'] },
        { text: 'Describe a challenging technical problem you solved.', keywords: ['challenge', 'problem', 'solution', 'debug'] },
        { text: 'How do you stay up-to-date with industry trends?', keywords: ['learn', 'courses', 'reading', 'practice'] },
        { text: 'Where do you see yourself in 2-3 years?', keywords: ['growth', 'lead', 'specialize', 'contribute'] }
    ];
    for (let i = 0; questions.length < count && i < generic.length; i++) questions.push(generic[i]);
    return questions.slice(0, count);
}

function startPersonalizedInterview(mode = 'text') {
    const questions = generatePersonalizedQuestions(skills || [], 5);
    // reuse existing beginInterview flow which provides real-time feedback
    beginInterview(mode, questions);
}

function computeIndustryStandardsComparison() {
    // compute top skills across job listings and show missing ones from user's skills
    const skillFreq = {};
    jobs.forEach(j => {
        (j.skills || []).forEach(s => { const key = String(s).toLowerCase(); skillFreq[key] = (skillFreq[key] || 0) + 1; });
    });
    const sorted = Object.keys(skillFreq).sort((a,b) => skillFreq[b]-skillFreq[a]);
    const top = sorted.slice(0, 10);
    const user = (skills || []).map(s => String(s).toLowerCase());
    const missing = top.filter(t => !user.includes(t));
    return { topIndustrySkills: top, missingSkills: missing };
}

function renderAnalytics() {
    const container = document.getElementById('analyticsContainer');
    if (!container) return;
    container.innerHTML = '';
    // summary
    const total = interviewHistory.length;
    const avgOverall = total ? Math.round(interviewHistory.reduce((s, it) => s + (it.avg || 0), 0) / total) : 0;

    const summary = document.createElement('div');
    summary.className = 'stat-card';
    summary.innerHTML = `<h3>Interview Performance</h3><div style="margin-top:8px">Sessions: <strong>${total}</strong> • Average score: <strong>${avgOverall}%</strong></div>`;
    container.appendChild(summary);

    // recent sessions
    const recent = document.createElement('div');
    recent.style.marginTop = '12px';
    recent.innerHTML = '<h4>Recent Sessions</h4>';
    if (!total) {
        recent.innerHTML += '<div class="stat-card">No interview sessions yet. Try the personalized mock interview to generate analytics.</div>';
    } else {
        interviewHistory.slice(0, 10).forEach(sess => {
            const dt = new Date(sess.ts).toLocaleString();
            const el = document.createElement('div');
            el.className = 'proof-card';
            el.style.padding = '10px';
            el.style.marginBottom = '8px';
            el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><div><strong>${dt}</strong><div style="color:#9ca3af">Mode: ${escapeHtml(sess.mode||'text')}</div></div><div style="font-size:1.1rem">Avg: <strong>${sess.avg}%</strong></div></div>`;
            recent.appendChild(el);
        });
    }
    container.appendChild(recent);

    // industry comparison
    const comp = computeIndustryStandardsComparison();
    const compEl = document.createElement('div');
    compEl.style.marginTop = '12px';
    compEl.innerHTML = `<h4>Industry Standards Comparison</h4><div class="stat-card"><div>Top industry skills: ${comp.topIndustrySkills.map(s=>escapeHtml(s)).join(', ')}</div><div style="margin-top:8px;color:#fca5a5">Missing key skills: ${comp.missingSkills.slice(0,5).map(s=>escapeHtml(s)).join(', ') || 'None detected'}</div></div>`;
    container.appendChild(compEl);
}

function updateProgressBar() {
    const progress = (currentStep / totalSteps) * 100;
    document.getElementById('progressFill').style.width = progress + '%';
}

function updateStepIndicators() {
    document.querySelectorAll('.step').forEach((step, index) => {
        const stepNum = index + 1;
        step.classList.remove('active', 'completed');
        
        if (stepNum === currentStep) {
            step.classList.add('active');
        } else if (stepNum < currentStep) {
            step.classList.add('completed');
        }
    });
}

function showStep(stepNum) {
    // Hide all steps
    document.querySelectorAll('.form-step').forEach(step => {
        step.classList.remove('active');
    });
    
    // Show current step
    document.getElementById('step' + stepNum).classList.add('active');
    
    // Update navigation buttons
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    
    if (stepNum === 1) {
        prevBtn.style.display = 'none';
    } else {
        prevBtn.style.display = 'block';
    }
    
    if (stepNum === totalSteps) {
        nextBtn.textContent = 'Complete';
        nextBtn.style.display = 'none'; // Hide on final step
    } else {
        nextBtn.textContent = stepNum === 3 ? 'Complete Profile' : 'Next Step';
        nextBtn.style.display = 'block';
    }
    
    updateProgressBar();
    updateStepIndicators();
}

function nextStep() {
    // When on Step 1, validate basic info before proceeding
    if (currentStep === 1) {
        clearFieldErrors();
        const ok = validateBasicInfo();
        if (!ok) return; // do not proceed until valid
    }

    // When on Step 3 (Skills & Proofs), ensure Aadhaar (if uploaded) matches profile
    if (currentStep === 3) {
        const okAadhaar = validateAadhaarMatch();
        if (!okAadhaar) return; // block proceeding until Aadhaar name matches
        // Also ensure uploaded certificates / marks cards have document names matching profile or Aadhaar
        const okDocs = validateDocumentProofs();
        if (!okDocs) return; // block progression until documents verified
    }

    if (currentStep < totalSteps) {
        currentStep++;
        showStep(currentStep);
    }
}

function previousStep() {
    if (currentStep > 1) {
        currentStep--;
        showStep(currentStep);
    }
}

// --- Basic Info Validation Helpers ---
function clearFieldErrors() {
    const ids = ['firstNameInput', 'lastNameInput', 'emailInput', 'phoneInput', 'locationInput'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        // remove sibling error node if present
        const next = el.nextElementSibling;
        if (next && next.classList && next.classList.contains('input-error')) next.remove();
        el.style.borderColor = '';
    });
}

function showFieldError(el, msg) {
    if (!el) return;
    // remove existing
    const next = el.nextElementSibling;
    if (next && next.classList && next.classList.contains('input-error')) next.remove();
    const span = document.createElement('span');
    span.className = 'input-error';
    span.textContent = msg;
    span.style.color = '#fb7185';
    span.style.fontSize = '0.9rem';
    span.style.display = 'block';
    span.style.marginTop = '6px';
    el.style.borderColor = '#ef4444';
    el.parentNode.insertBefore(span, el.nextSibling);
}

function validateBasicInfo() {
    // Basic validations: name should not contain emojis or numbers or lame tokens
    const firstEl = document.getElementById('firstNameInput');
    const lastEl = document.getElementById('lastNameInput');
    const phoneEl = document.getElementById('phoneInput');

    const first = firstEl ? String(firstEl.value || '').trim() : '';
    const last = lastEl ? String(lastEl.value || '').trim() : '';
    const phone = phoneEl ? String(phoneEl.value || '').trim() : '';

    let valid = true;

    // name presence
    if (!first) {
        showFieldError(firstEl, 'Please enter your first name.');
        valid = false;
    }

    const fullName = (first + ' ' + last).trim();

    // emoji detection (basic Unicode ranges)
    const emojiRe = /[\u{1F300}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
    if (fullName && emojiRe.test(fullName)) {
        showFieldError(firstEl, 'Name must not include emojis.');
        valid = false;
    }

    // digits in name
    if (fullName && /\d/.test(fullName)) {
        showFieldError(firstEl, 'Name must not contain numbers.');
        valid = false;
    }

    // lame/suspicious name tokens
    const suspicious = ['king', 'queen', 'boss', 'admin', 'support', 'love', 'test', 'user', 'abc', 'xyz'];
    const lowerName = fullName.toLowerCase();
    for (const tok of suspicious) {
        // check as whole word or equal
        const pattern = new RegExp('\\b' + tok.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') + '\\b', 'i');
        if (pattern.test(lowerName)) {
            showFieldError(firstEl, 'Please use a real personal name (not a generic or promotional name).');
            valid = false;
            break;
        }
    }

    // phone checks: digits only and length
    const digits = phone.replace(/\D/g, '');
    if (!digits) {
        showFieldError(phoneEl, 'Please enter your phone number.');
        valid = false;
    } else {
        // require 10 digits for this flow
        if (digits.length !== 10) {
            showFieldError(phoneEl, 'Phone number must contain 10 digits.');
            valid = false;
        }
    }

    return valid;
}

// Skills Management
function addSkill() {
    const skillInput = document.getElementById('skillInput');
    const skill = skillInput.value.trim();
    
    if (skill && !skills.includes(skill)) {
        skills.push(skill);
        renderSkills();
        skillInput.value = '';
    }
}

function removeSkill(skill) {
    skills = skills.filter(s => s !== skill);
    renderSkills();
}

function renderSkills() {
    const container = document.getElementById('skillsContainer');
    container.innerHTML = '';
    
    skills.forEach(skill => {
        const badge = document.createElement('div');
        badge.className = 'skill-badge';
        badge.innerHTML = `
            ${skill}
            <i class="fas fa-times" onclick="removeSkill('${skill}')"></i>
        `;
        container.appendChild(badge);
    });
}

// Allow Enter key to add skill
document.addEventListener('DOMContentLoaded', function() {
    const skillInput = document.getElementById('skillInput');
    if (skillInput) {
        skillInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                addSkill();
            }
        });
    }
});

// Proof Upload
function uploadProof(type) {
    if (type === 'Certificate') {
        document.getElementById('certificateInput').click();
    } else if (type === 'Document') {
        document.getElementById('documentInput').click();
    } else if (type === 'Aadhaar') {
        document.getElementById('aadhaarInput').click();
    } else {
        // For GitHub, Portfolio - handle as links
        const raw = prompt(`Enter your ${type} link or username:`);
        if (raw && raw.trim()) {
            let link = raw.trim();
            // If GitHub, allow users to enter username only and normalize to full URL
            if ((type || '').toLowerCase() === 'github') {
                // strip surrounding whitespace and possible @
                link = link.replace(/^@+/, '').trim();
                // if user provided only username (no slash or dot), build github url
                if (!/github\.com/i.test(link)) {
                    // if it looks like a plain username (no spaces, no slashes)
                    if (/^[A-Za-z0-9\-]+$/.test(link)) {
                        link = `https://github.com/${link}`;
                    } else {
                        // fallback: prefix with https:// if missing
                        if (!/^https?:\/\//i.test(link)) link = 'https://' + link;
                    }
                } else {
                    // ensure scheme
                    if (!/^https?:\/\//i.test(link)) link = 'https://' + link.replace(/^\/+/, '');
                }
                // try to extract username for display
                try {
                    const m = link.match(/github\.com\/([-A-Za-z0-9_]+)/i);
                    if (m && m[1]) {
                        uploadedProofs.push({ type, link, name: m[1] });
                    } else {
                        uploadedProofs.push({ type, link });
                    }
                } catch (e) { uploadedProofs.push({ type, link }); }
            } else {
                // generic portfolio link
                if (!/^https?:\/\//i.test(link)) link = 'https://' + link;
                uploadedProofs.push({ type, link });
            }
            renderUploadedProofs();
            saveUploadedProofs();
        }
    }
}

function handleFileUpload(type, input) {
    const file = input.files[0];
    if (file) {
        // Simulate upload progress
        const progressItem = document.createElement('div');
        progressItem.className = 'upload-progress';
        progressItem.innerHTML = `
            <div class="progress-bar">
                <div class="progress-fill" style="width: 0%"></div>
            </div>
            <span>Uploading ${file.name}...</span>
        `;
        document.getElementById('uploadedProofs').appendChild(progressItem);

        // Simulate upload
        let progress = 0;
        const interval = setInterval(() => {
            progress += 10;
            progressItem.querySelector('.progress-fill').style.width = progress + '%';
            if (progress >= 100) {
                clearInterval(interval);
                // store file with object URL so it can be viewed
                const url = URL.createObjectURL(file);
                // validate file for scams / correctness
                isPotentialScam(file, type).then(result => {
                    if (result.suspicious) {
                        const proceed = confirm(`Warning: this file may be invalid. Reason: ${result.reason}\nDo you still want to upload it?`);
                        if (!proceed) return;
                    }
                        const proof = { type, name: file.name, url, raw: file };
                        if (result.suspicious) { proof.suspicious = true; proof.suspiciousReason = result.reason; }
                        // For Aadhaar, ask user for the name shown on the card and attach it to the proof
                        const lowType = (type || '').toLowerCase();
                        if (lowType === 'aadhaar') {
                            // push tentatively so UI shows the upload progress; final state will be set by modal
                            uploadedProofs.push(proof);
                            renderUploadedProofs();
                            // prompt user to enter Aadhaar name (async) and update proof via modal
                            promptAadhaarName(proof).then(aadhaarName => {
                                if (aadhaarName) {
                                        proof.aadhaarName = aadhaarName;
                                        // run centralized verification against profile/Aadhaar
                                        try { verifyProofAgainstProfile(proof); } catch (e) {}
                                        if (proof.suspicious) {
                                            alert('Aadhaar name does not match your profile name. The uploaded Aadhaar will be marked as invalid.');
                                        }
                                    renderUploadedProofs();
                                }
                                saveUploadedProofs();
                            }).catch(() => {
                                // if modal cancelled, mark as suspicious
                                proof.suspicious = true;
                                proof.suspiciousReason = 'Aadhaar name not provided';
                                renderUploadedProofs();
                                saveUploadedProofs();
                            });
                        } else if (lowType.includes('cert') || lowType.includes('marks')) {
                            // For certificates and marks cards, ask user to enter the name printed on the document
                            uploadedProofs.push(proof);
                            renderUploadedProofs();
                            promptDocumentName(proof).then(docName => {
                                if (docName) {
                                    proof.docName = docName;
                                    // run centralized verification
                                    try { verifyProofAgainstProfile(proof); } catch (e) {}
                                    if (proof.suspicious) {
                                        alert('Warning: The name on the uploaded document does not match your profile or Aadhaar name. The document will be marked as invalid. Please re-upload a matching document to proceed.');
                                    }
                                    renderUploadedProofs();
                                    saveUploadedProofs();
                                }
                            }).catch(() => {
                                proof.suspicious = true;
                                proof.suspiciousReason = 'Document name not provided';
                                renderUploadedProofs();
                                saveUploadedProofs();
                            });
                        } else {
                            uploadedProofs.push(proof);
                            renderUploadedProofs();
                        }
                }).catch(() => {
                    // on validation error, still add but mark unsafe
                        const proof = { type, name: file.name, url, raw: file, suspicious: true, suspiciousReason: 'Validation failed' };
                        if (type && type.toLowerCase() === 'aadhaar') {
                            uploadedProofs.push(proof);
                            renderUploadedProofs();
                            // prompt for name even if validation failed
                            promptAadhaarName(proof).then(aadhaarName => { proof.aadhaarName = aadhaarName; renderUploadedProofs(); }).catch(() => {});
                        } else {
                            uploadedProofs.push(proof);
                            renderUploadedProofs();
                        }
                });
            }
        }, 200);
    }
}

function renderUploadedProofs() {
    const container = document.getElementById('uploadedProofs');
    container.innerHTML = '';

    uploadedProofs.forEach((proof, idx) => {
        // re-verify proof against current profile/Aadhaar every render
        try { verifyProofAgainstProfile(proof); } catch (e) {}
        const div = document.createElement('div');
        div.className = 'proof-item';

        const meta = document.createElement('div');
        meta.className = 'proof-meta';

        const title = document.createElement('div');
        title.className = 'proof-title';
        const label = proof.name || proof.link || 'Unnamed';
        title.textContent = (proof.type ? proof.type + ': ' : '') + label;
        meta.appendChild(title);

        if (proof.docName) {
            const dn = document.createElement('div');
            dn.className = 'proof-docname';
            dn.textContent = 'Document name: ' + proof.docName;
            dn.style.fontSize = '0.9rem'; dn.style.color = '#c7d2fe'; dn.style.marginTop = '6px';
            meta.appendChild(dn);
        }

        if (proof.aadhaarName) {
            const an = document.createElement('div');
            an.className = 'proof-aadhaarname';
            an.textContent = 'Aadhaar name: ' + proof.aadhaarName;
            an.style.fontSize = '0.9rem'; an.style.color = '#c7d2fe'; an.style.marginTop = '6px';
            meta.appendChild(an);
        }

        div.appendChild(meta);

        const actions = document.createElement('div');
        actions.className = 'proof-actions';

        if (proof.suspicious) {
            const s = document.createElement('span');
            s.className = 'invalid-badge';
            s.title = proof.suspiciousReason || '';
            s.textContent = 'Invalid';
            s.style.marginRight = '8px'; s.style.fontWeight = '700';
            actions.appendChild(s);
        }

        if (proof.url) {
            const a = document.createElement('button');
            a.className = 'btn btn-outline';
            a.textContent = 'View';
            a.onclick = () => viewProof(proof.url, escapeHtml(label));
            actions.appendChild(a);
        }

        if (proof.link) {
            const l = document.createElement('a');
            l.className = 'btn btn-primary';
            l.href = proof.link;
            l.target = '_blank';
            l.textContent = 'Open Link';
            actions.appendChild(l);
        }

        const rem = document.createElement('button');
        rem.className = 'btn btn-outline';
        rem.style.marginLeft = '8px';
        rem.textContent = 'Remove';
        rem.onclick = () => {
            if (proof.suspicious) {
                if (!confirm('This proof is marked invalid. Remove it from your uploads?')) return;
            }
            removeProof(idx);
        };
        actions.appendChild(rem);

        div.appendChild(actions);

        container.appendChild(div);
    });
    // persist lightweight proof metadata (do not store raw File objects)
    saveUploadedProofs();
}

function saveUploadedProofs() {
    try {
        const serial = uploadedProofs.map(p => ({
            type: p.type,
            name: p.name || '',
            link: p.link || '',
            suspicious: !!p.suspicious,
            suspiciousReason: p.suspiciousReason || '',
            aadhaarName: p.aadhaarName || '',
            docName: p.docName || ''
        }));
        localStorage.setItem(STORAGE_KEYS.UPLOADED_PROOFS, JSON.stringify(serial));
    } catch (e) {
        console.warn('Could not save uploaded proofs', e);
    }
}

function loadUploadedProofs() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.UPLOADED_PROOFS);
        if (!raw) return;
        const arr = JSON.parse(raw);
        if (!Array.isArray(arr)) return;
        // restore minimal proof objects; URLs and raw File objects are not restorable
        uploadedProofs = arr.map(p => ({
            type: p.type,
            name: p.name,
            link: p.link,
            suspicious: !!p.suspicious,
            suspiciousReason: p.suspiciousReason || '',
            aadhaarName: p.aadhaarName || '',
            docName: p.docName || ''
        }));
            // run verification on loaded proofs against current profile/Aadhaar
            uploadedProofs.forEach(p => verifyProofAgainstProfile(p));
        renderUploadedProofs();
    } catch (e) {
        console.warn('Could not load uploaded proofs', e);
    }
}

// Basic heuristic validation to detect suspicious files or incorrect Aadhaar uploads.
// Note: This is a lightweight client-side heuristic only. For reliable checks use server-side OCR/verification.
function isPotentialScam(file, expectedType) {
    return new Promise((resolve, reject) => {
        try {
            const name = (file.name || '').toLowerCase();
            const ext = (file.name || '').split('.').pop().toLowerCase();
            const allowedExt = ['pdf', 'jpg', 'jpeg', 'png'];
            // flag if extension is not allowed
            if (!allowedExt.includes(ext)) {
                return resolve({ suspicious: true, reason: `Unsupported file type: .${ext}` });
            }

            // suspicious filename tokens
            const suspiciousTokens = ['password', 'pwd', 'otp', 'cvv', 'ssn', 'account', 'bank', 'pin', 'secret', 'dummy', 'test', 'sample', 'template'];
            for (const t of suspiciousTokens) {
                if (name.includes(t)) return resolve({ suspicious: true, reason: `Filename contains suspicious token: "${t}"` });
            }

            // If expected Aadhaar, try to ensure filename hints at Aadhaar — otherwise warn but allow user to confirm
            if (expectedType && expectedType.toLowerCase().includes('aadhaar')) {
                const aadhaarTokens = ['aadhaar', 'aadhar', 'uidai', 'adhar'];
                const hasAadhaarToken = aadhaarTokens.some(tok => name.includes(tok));
                if (!hasAadhaarToken) {
                    // not definitive scam, but warn the user
                    return resolve({ suspicious: true, reason: 'Aadhaar files usually include "aadhaar"/"aadhar" in filename; please ensure this is your Aadhaar document.' });
                }
            }

            // Attempt a lightweight text scan for PDFs or text-based files for red-flag keywords
            const reader = new FileReader();
            reader.onerror = () => {
                // cannot read — assume ok
                resolve({ suspicious: false });
            };
            // read some bytes as text (may be binary for images but harmless)
            reader.onload = (e) => {
                try {
                    const text = (e.target.result || '').toString().toLowerCase();
                    const redFlags = ['password', 'otp', 'bank', 'account number', 'cvv', 'pin'];
                    for (const rf of redFlags) {
                        if (text.includes(rf)) return resolve({ suspicious: true, reason: `File content contains sensitive token: "${rf}"` });
                    }
                    resolve({ suspicious: false });
                } catch (err) {
                    resolve({ suspicious: false });
                }
            };

            // read first chunk (as text) for fast scan
            try {
                reader.readAsText(file.slice(0, 20000));
            } catch (err) {
                resolve({ suspicious: false });
            }
        } catch (err) {
            reject(err);
        }
    });
}

// Helper to escape single quotes when embedding in onclick
function escapeHtml(str) {
    return String(str).replace(/'/g, "\\'").replace(/\"/g, '\\"');
}

function viewProof(url, label) {
    // open a simple viewer modal for images/pdf
    const modalHTML = `
        <div id="proofViewerModal" class="modal-overlay">
            <div class="modal-content">
                <div class="modal-header">
                    <h2>View Proof - ${label}</h2>
                    <button class="modal-close" onclick="closeProofViewer()">&times;</button>
                </div>
                <div class="modal-body">
                    <div style="text-align:center">
                        <iframe src="${url}" style="width:100%;height:70vh;border:none;"></iframe>
                    </div>
                </div>
                <div class="modal-footer">
                    <a class="btn btn-outline" href="${url}" download>Download</a>
                    <button class="btn btn-primary" onclick="closeProofViewer()">Close</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function closeProofViewer() {
    const modal = document.getElementById('proofViewerModal');
    if (modal) modal.remove();
}

// Generic Add Proof handlers to allow uploading more than the four preset types
function addGenericProof() {
    const t = prompt('Enter proof type or title (e.g., Certificate, Project, Video, Other):', 'Proof');
    if (!t) return;
    pendingGenericProofType = t.trim();
    const input = document.getElementById('genericFileInput');
    if (input) input.click();
}

function handleGenericFileUpload(input) {
    const files = Array.from(input.files || []);
    if (!files.length) return;

    files.forEach(file => {
        // show small progress UI similar to handleFileUpload
        const progressItem = document.createElement('div');
        progressItem.className = 'upload-progress';
        progressItem.innerHTML = `
            <div class="progress-bar">
                <div class="progress-fill" style="width: 0%"></div>
            </div>
            <span>Uploading ${file.name}...</span>
        `;
        const uploadedContainer = document.getElementById('uploadedProofs');
        if (uploadedContainer) uploadedContainer.appendChild(progressItem);

        let progress = 0;
        const interval = setInterval(() => {
            progress += 20;
            const fill = progressItem.querySelector('.progress-fill');
            if (fill) fill.style.width = progress + '%';
                if (progress >= 100) {
                clearInterval(interval);
                const url = URL.createObjectURL(file);
                // validate file when using generic upload
                isPotentialScam(file, pendingGenericProofType || 'Proof').then(result => {
                        if (result.suspicious) {
                            const proceed = confirm(`Warning: this file may be invalid. Reason: ${result.reason}\nDo you still want to upload it?`);
                            if (!proceed) return;
                        }
                    const proof = { type: pendingGenericProofType || 'Proof', name: file.name, url, raw: file };
                    if (result.suspicious) { proof.suspicious = true; proof.suspiciousReason = result.reason; }
                        const lowType = (pendingGenericProofType || '').toLowerCase();
                        if (lowType.includes('cert') || lowType.includes('marks')) {
                            uploadedProofs.push(proof);
                            renderUploadedProofs();
                            // ask for document name and validate
                            promptDocumentName(proof).then(docName => {
                                if (docName) {
                                    proof.docName = docName;
                                    // centralized verification
                                    try { verifyProofAgainstProfile(proof); } catch (e) {}
                                        if (proof.suspicious) {
                                            alert('Warning: The name on the uploaded document does not match your profile or Aadhaar name. The document will be marked as invalid.');
                                        }
                                    renderUploadedProofs();
                                    saveUploadedProofs();
                                }
                            }).catch(() => { proof.suspicious = true; proof.suspiciousReason = 'Document name not provided'; renderUploadedProofs(); saveUploadedProofs(); });
                        } else {
                            uploadedProofs.push(proof);
                            renderUploadedProofs();
                            saveUploadedProofs();
                        }
                }).catch(() => {
                        uploadedProofs.push({ type: pendingGenericProofType || 'Proof', name: file.name, url, raw: file, suspicious: true, suspiciousReason: 'Validation failed' });
                        renderUploadedProofs();
                        saveUploadedProofs();
                });
            }
        }, 150);
    });

    // reset input and pending type
    try { input.value = ''; } catch (e) {}
    pendingGenericProofType = '';
}

// Job Feed
const jobs = [
    {
        id: 1,
        title: "Frontend Developer",
        company: "Infosys India",
        location: "Bangalore, Karnataka",
        salary: "₹6-10 LPA",
        type: "Full-time",
        matchScore: 98,
        acceptedDegrees: ['btech','mtech','bsc','msc'],
        email: 'careers@infosys-india.com',
        phone: '+91-80-1234-5678',
        // number of openings for this role (allows showing >10 openings)
        openings: 12,
        skills: ["React", "TypeScript", "Tailwind CSS"],
        postedDays: 2,
        description: "Looking for a passionate frontend developer with React experience..."
    },
    {
        id: 2,
        title: "UI/UX Designer",
        company: "DesignHub",
        location: "Mumbai, Maharashtra",
        salary: "₹5-8 LPA",
        type: "Full-time",
        matchScore: 95,
        acceptedDegrees: ['ba','btech','mba'],
        email: 'hr@designhub.com',
        phone: '+91-22-2345-6789',
        skills: ["Figma", "Adobe XD", "Prototyping"],
        postedDays: 1,
        description: "Seeking a creative UI/UX designer to join our design team..."
    },
    {
        id: 3,
        title: "Data Analyst",
        company: "Analytics Vision",
        location: "Hyderabad, Telangana",
        salary: "₹7-12 LPA",
        type: "Full-time",
        matchScore: 92,
        acceptedDegrees: ['bsc','msc','btech'],
        email: 'talent@analyticsvision.com',
        phone: '+91-40-2345-6780',
        skills: ["Python", "SQL", "Power BI"],
        postedDays: 3,
        description: "Join our data team to derive insights from complex datasets..."
    },
    {
        id: 4,
        title: "Content Writer",
        company: "Prime MediaWorks",
        location: "Delhi NCR",
        salary: "₹4-6 LPA",
        type: "Full-time",
        matchScore: 89,
        acceptedDegrees: ['ba','bcom','mba'],
        email: 'hello@primemediaworks.com',
        phone: '+91-11-2345-6700',
        skills: ["Content Writing", "SEO", "Research"],
        postedDays: 4,
        description: "Looking for a creative content writer with excellent writing skills..."
    },
    {
        id: 5,
        title: "Business Analyst",
        company: "FinServe Solutions",
        location: "Pune, Maharashtra",
        salary: "₹6-10 LPA",
        type: "Full-time",
        matchScore: 87,
        acceptedDegrees: ['bcom','mba','btech'],
        email: 'careers@finserve.co.in',
        phone: '+91-20-1234-5600',
        skills: ["Excel", "Business Analysis", "Communication"],
        postedDays: 5,
        description: "Seeking a business analyst to bridge the gap between IT and business..."
    },
    {
        id: 6,
        title: "Digital Marketing Executive",
        company: "GrowthLabs",
        location: "Chennai, Tamil Nadu",
        salary: "₹4-7 LPA",
        type: "Full-time",
        matchScore: 85,
        acceptedDegrees: ['bcom','mba','ba'],
        email: 'jobs@growthlabs.io',
        phone: '+91-44-2345-6701',
        skills: ["Social Media", "Google Ads", "Analytics"],
        postedDays: 2,
        description: "Join our marketing team to drive digital growth strategies..."
    },
    {
        id: 7,
        title: "Backend Developer",
        company: "CodeMasters",
        location: "Pune , Maharashtra",
        salary: "₹8-14 LPA",
        type: "Full-time",
        matchScore: 94,
        acceptedDegrees: ['btech','mtech','bsc','msc'],
        email: 'recruit@codemasters.io',
        phone: '+91-20-9876-5432',
        skills: ["Node.js", "MongoDB", "Express"],
        postedDays: 1,
        description: "Experienced backend developer needed for scalable web applications..."
    },
    {
        id: 8,
        title: "DevOps Engineer",
        company: "CloudTech Solutions",
        location: "Hyderabad, Telangana",
        salary: "₹10-16 LPA",
        type: "Full-time",
        matchScore: 91,
        acceptedDegrees: ['btech','mtech'],
        email: 'hr@cloudtechsolutions.com',
        phone: '+91-40-9988-7766',
        skills: ["AWS", "Docker", "Kubernetes"],
        postedDays: 3,
        description: "Join our DevOps team to manage cloud infrastructure and CI/CD pipelines..."
    },
    {
        id: 9,
        title: "Mobile App Developer",
        company: "AppInnovate",
        location: "Mumbai, Maharashtra",
        salary: "₹7-12 LPA",
        type: "Full-time",
        matchScore: 88,
        acceptedDegrees: ['btech','mtech'],
        email: 'talent@appinnovate.com',
        phone: '+91-22-9988-1122',
        skills: ["React Native", "Flutter", "iOS/Android"],
        postedDays: 4,
        description: "Develop cutting-edge mobile applications for our growing user base..."
    },
    {
        id: 10,
        title: "Cybersecurity Analyst",
        company: "SecureNet",
        location: "Delhi NCR",
        salary: "₹9-15 LPA",
        type: "Full-time",
        matchScore: 93,
        acceptedDegrees: ['btech','mtech'],
        email: 'securitycareers@securenet.com',
        phone: '+91-11-7788-6655',
        skills: ["Network Security", "Ethical Hacking", "SIEM"],
        postedDays: 2,
        description: "Protect our systems from cyber threats and ensure data security..."
    },
    {
        id: 11,
        title: "Product Manager",
        company: "Microsoft ",
        location: "Bangalore, Karnataka",
        salary: "₹12-20 LPA",
        type: "Full-time",
        matchScore: 90,
        acceptedDegrees: ['mba','btech'],
        email: 'careers@microsoft.com',
        phone: '+91-80-3333-4444',
        skills: ["Product Strategy", "Agile", "Analytics"],
        postedDays: 5,
        description: "Lead product development from ideation to launch..."
    },
    {
        id: 12,
        title: "Data Scientist",
        company: "Accenture",
        location: "Pune, Maharashtra , Banglore , Karnataka",
        salary: "₹11-18 LPA",
        type: "Full-time",
        matchScore: 96,
        acceptedDegrees: ['msc','mtech','btech'],
        email: 'careers@accenture.com',
        phone: '+91-20-4444-5555',
        skills: ["Machine Learning", "Python", "TensorFlow"],
        postedDays: 1,
        description: "Apply advanced analytics and ML techniques to solve complex problems..."
    }
];


// Per-company contact details (used on Contact Company page and in chat modal)
const COMPANY_CONTACTS = {
    'Infosys India': { email: 'careers@infosys-india.com', phone: '+91-80-1234-5678' },
    'DesignHub': { email: 'hr@designhub.com', phone: '+91-22-2345-6789' },
    'Analytics Vision': { email: 'talent@analyticsvision.com', phone: '+91-40-2345-6780' },
    'Prime MediaWorks': { email: 'hello@primemediaworks.com', phone: '+91-11-2345-6700' },
    'FinServe Solutions': { email: 'careers@finserve.co.in', phone: '+91-20-1234-5600' },
    'GrowthLabs': { email: 'jobs@growthlabs.io', phone: '+91-44-2345-6701' },
    'CodeMasters': { email: 'recruit@codemasters.io', phone: '+91-20-9876-5432' },
    'CloudTech Solutions': { email: 'hr@cloudtechsolutions.com', phone: '+91-40-9988-7766' },
    'AppInnovate': { email: 'talent@appinnovate.com', phone: '+91-22-9988-1122' },
    'SecureNet': { email: 'securitycareers@securenet.com', phone: '+91-11-7788-6655' },
    'Microsoft': { email: 'careers@microsoft.com', phone: '+91-80-3333-4444' },
    'Accenture': { email: 'careers@accenture.com', phone: '+91-20-4444-5555' }
};

let jobsToShow = 6; // Initially show 6 jobs
let savedJobs = []; // Initialize savedJobs array

// Filtering / search state
let filteredAndSortedJobs = jobs.slice(); // viewable list after search/filters
let activeFilters = { location: '', type: '', minMatch: 0, skills: [] };
let currentSearchQuery = '';

function getMatchClass(score) {
    if (score >= 90) return 'match-high';
    if (score >= 80) return 'match-medium';
    return 'match-low';
}

function toggleSaveJob(jobId) {
    const index = savedJobs.indexOf(jobId);
    if (index > -1) {
        savedJobs.splice(index, 1);
    } else {
        savedJobs.push(jobId);
    }
    renderJobs();
    updateSavedJobsCount();
}

function updateSavedJobsCount() {
    const countElement = document.getElementById('savedJobsCount');
    if (countElement) {
        countElement.textContent = savedJobs.length;
    }
}

function renderJobs() {
    const container = document.getElementById('jobListings');
    if (!container) return;
    
    container.innerHTML = '';
    // render only up to jobsToShow items from the filtered/sorted list
    const toRender = filteredAndSortedJobs.slice(0, jobsToShow);
    
    toRender.forEach(job => {
        const isSaved = savedJobs.includes(job.id);
        const jobCard = document.createElement('div');
        jobCard.className = 'job-card';
        
        const skillsHTML = job.skills.map(skill => `<span class="job-skill">${skill}</span>`).join('');
        const acceptedHTML = (Array.isArray(job.acceptedDegrees) && job.acceptedDegrees.length)
            ? job.acceptedDegrees.map(d => `<span class="job-skill">${DEGREE_LABELS[d] || String(d)}</span>`).join(' ')
            : '';
        
        jobCard.innerHTML = `
            <div class="job-header">
                <div class="job-logo">
                    <i class="fas fa-briefcase"></i>
                </div>
                <div class="job-details">
                    <div class="job-title-row">
                        <div>
                            <div class="job-title">${job.title}</div>
                            <div class="job-company">${job.company}</div>
                        </div>
                        <div class="match-badge ${getMatchClass(job.matchScore)}">
                            ${job.matchScore}% Match
                        </div>
                    </div>
                    
                    <div class="job-info">
                        <div class="job-info-item">
                            <i class="fas fa-map-marker-alt"></i>
                            ${job.location}
                        </div>
                        <div class="job-info-item">
                            <i class="fas fa-dollar-sign"></i>
                            ${job.salary}
                        </div>
                        <div class="job-info-item">
                            <i class="fas fa-clock"></i>
                            ${job.type}
                        </div>
                        ${acceptedHTML ? `<div class="job-info-item"><strong>Accepted degrees:</strong> ${acceptedHTML}</div>` : ''}
                        <div class="job-info-item">
                            <i class="fas fa-clock"></i>
                            Posted ${job.postedDays} days ago
                        </div>
                    </div>
                    
                    <div class="job-skills">
                        ${skillsHTML}
                    </div>
                    
                    <div class="job-description">
                        ${job.description}
                    </div>
                    
                    <div class="job-actions">
                        <button class="btn btn-primary" onclick="openJobApplication(${job.id})">
                            Apply Now
                            <i class="fas fa-external-link-alt"></i>
                        </button>
                        <button class="btn ${isSaved ? 'btn-saved' : 'btn-outline'}" onclick="toggleSaveJob(${job.id})">
                            <i class="fas fa-heart ${isSaved ? 'fas' : 'far'}"></i>
                            ${isSaved ? 'Saved' : 'Save Job'}
                        </button>
                        <button class="btn btn-outline" onclick="viewJobDetails(${job.id})">
                            View Details
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        container.appendChild(jobCard);
    });

    // Manage Load More button visibility
    const loadMoreBtn = document.getElementById('loadMoreJobsBtn');
    if (loadMoreBtn) {
        if (jobsToShow >= jobs.length) {
            loadMoreBtn.style.display = 'none';
        } else {
            loadMoreBtn.style.display = 'inline-flex';
        }
    }
}

function loadMoreJobs() {
    // reveal 6 more jobs each time
    const increment = 6;
    jobsToShow = Math.min(filteredAndSortedJobs.length, jobsToShow + increment);
    renderJobs();
    // optional: scroll to newly revealed section
    const container = document.getElementById('jobListings');
    if (container) container.lastElementChild && container.lastElementChild.scrollIntoView({ behavior: 'smooth' });
}

// Contact HR: render a list of jobs grouped by company and allow messaging HR
function renderHRPage() {
    const container = document.getElementById('hrContactsContainer');
    if (!container) return;

    const q = (document.getElementById('hrSearchInput') || { value: '' }).value.trim().toLowerCase();

    // group jobs by company
    const groups = {};
    jobs.forEach(job => {
        const name = (job.company || 'Unknown').trim();
        if (q) {
            // filter by company or title or location
            const hay = `${job.company} ${job.title} ${job.location}`.toLowerCase();
            if (!hay.includes(q)) return;
        }
        if (!groups[name]) groups[name] = [];
        groups[name].push(job);
    });

    container.innerHTML = '';
    Object.keys(groups).sort().forEach(company => {
        const section = document.createElement('div');
        section.className = 'job-card';

        // Resolve company contact by trimmed key (defensive against trailing spaces)
        const contact = COMPANY_CONTACTS[(company||'').trim()] || {};
        const contactHTML = (contact.email || contact.phone) ? `
            <div style="font-size:0.9rem;color:#9ca3af;margin-top:6px">
                ${contact.email ? `<div><i class="fas fa-envelope"></i> ${escapeHtml(contact.email)}</div>` : ''}
                ${contact.phone ? `<div><i class="fas fa-phone"></i> ${escapeHtml(contact.phone)}</div>` : ''}
            </div>
        ` : '';

        const jobsHTML = groups[company].map(j => {
            // per-job contact (prefer job-level contact, fallback to COMPANY_CONTACTS)
            const jobContactSource = { email: j.email, phone: j.phone };
            const fallback = COMPANY_CONTACTS[(j.company||'').trim()] || {};
            const jobEmail = jobContactSource.email || fallback.email || '';
            const jobPhone = jobContactSource.phone || fallback.phone || '';
            const jobContactHTML = (jobEmail || jobPhone) ? `\n                    <div style="font-size:0.85rem;color:#9ca3af;margin-top:6px">${jobEmail ? `<div><i class=\"fas fa-envelope\"></i> ${escapeHtml(jobEmail)}</div>` : ''}${jobPhone ? `<div><i class=\"fas fa-phone\"></i> ${escapeHtml(jobPhone)}</div>` : ''}</div>` : '';

            return `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <div style="flex:1">
                    <div style="font-weight:600;color:#fff">${escapeHtml(j.title)}</div>
                    <div style="font-size:0.9rem;color:#cbd5e1">${escapeHtml(j.location)} • ${escapeHtml(j.type)} • ${escapeHtml(j.salary)}</div>
                    ${jobContactHTML}
                </div>
                <div style="margin-left:12px">
                    <button class="btn btn-outline" onclick="openHRChat(${j.id})">Message Representative</button>
                </div>
            </div>
        `;
        }).join('');

        // compute total openings for this company (sum job.openings or default 1 per job)
    // Treat unspecified job.openings as 10 by default (show larger availability)
    const openingsCount = groups[company].reduce((sum, j) => sum + (Number(j.openings) || 10), 0);
        section.innerHTML = `
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px">
                <div style="width:48px;height:48px;border-radius:8px;background:rgba(99,102,241,0.15);display:flex;align-items:center;justify-content:center;font-weight:700;color:#c7d2fe">${escapeHtml(company.split(' ').map(s=>s[0]||'').slice(0,2).join(''))}</div>
                <div>
                    <div style="font-weight:700;color:#fff">${escapeHtml(company)}</div>
                    <div style="font-size:0.9rem;color:#9ca3af">${openingsCount} open role(s)</div>
                    ${contactHTML}
                </div>
            </div>
            <div style="padding:8px 0">${jobsHTML}</div>
        `;
        container.appendChild(section);
    });
}

// Open a chat modal to message Representative for a given job id
function openHRChat(jobId) {
    const job = jobs.find(j => j.id === jobId);
    if (!job) return;
    closeHRChat();

    // Prefer job-level contact; fall back to company mapping
    const fallbackContact = COMPANY_CONTACTS[(job.company||'').trim()] || {};
    const contactEmail = job.email || fallbackContact.email || '';
    const contactPhone = job.phone || fallbackContact.phone || '';
    const contactLine = (contactEmail || contactPhone) ? `<div style="font-size:0.9rem;color:#9ca3af;margin-top:6px">${contactEmail ? `<span style=\"margin-right:12px\"><i class=\"fas fa-envelope\"></i> ${escapeHtml(contactEmail)}</span>` : ''}${contactPhone ? `<span><i class=\"fas fa-phone\"></i> ${escapeHtml(contactPhone)}</span>` : ''}</div>` : '';

    const modalHTML = `
        <div id="hrChatModal" class="modal-overlay">
            <div class="modal-content" style="max-width:700px;">
                <div class="modal-header">
                    <div style="display:flex;flex-direction:column;gap:6px">
                        <h2 style="margin:0">Chat with ${escapeHtml(job.company)} Representative</h2>
                        ${contactLine}
                    </div>
                    <button class="modal-close" onclick="closeHRChat()">&times;</button>
                </div>
                <div class="modal-body" id="hrChatBody" style="max-height:50vh;overflow:auto;padding:12px;background:linear-gradient(to bottom,#0b1220, #071023);">
                    <div style="color:#9ca3af;margin-bottom:8px">You are messaging about: <strong style="color:#fff">${escapeHtml(job.title)}</strong></div>
                    <!-- messages will be appended here -->
                </div>
                <div class="modal-footer" style="display:flex;gap:8px;align-items:center;">
                    <input id="hrMessageInput" type="text" placeholder="Write a message to HR..." style="flex:1;padding:8px;border-radius:6px;background:rgba(31,41,55,0.4);border:1px solid rgba(148,163,184,0.06);color:#fff">
                    <button class="btn btn-primary" onclick="sendMessageToHR(${job.id})">Send</button>
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
    // mark jobId on modal for persistence
    const modal = document.getElementById('hrChatModal');
    if (modal) {
        modal.dataset.jobId = String(job.id);
    }

    // load previous chat history for this job
    const history = hrChatHistory[String(job.id)] || [];
    const bodyEl = document.getElementById('hrChatBody');
    if (bodyEl && history.length) {
        history.forEach(m => appendHRMessage(m.text, m.from));
    }
}

function closeHRChat() {
    const modal = document.getElementById('hrChatModal');
    if (modal) modal.remove();
}

function appendHRMessage(text, from='user') {
    const body = document.getElementById('hrChatBody');
    if (!body) return;
    const el = document.createElement('div');
    el.style.marginBottom = '8px';
    if (from === 'user') {
        el.innerHTML = `<div style="text-align:right"><div style="display:inline-block;background:#0ea5a6;padding:8px;border-radius:8px;color:#011">${escapeHtml(text)}</div></div>`;
    } else {
        el.innerHTML = `<div style="text-align:left"><div style="display:inline-block;background:#1f2937;padding:8px;border-radius:8px;color:#e5e7eb">${escapeHtml(text)}</div></div>`;
    }
    body.appendChild(el);
    body.scrollTop = body.scrollHeight;
    // persist to history for the currently open job (if modal exists)
    try {
        const modal = document.getElementById('hrChatModal');
        if (modal && modal.dataset && modal.dataset.jobId) {
            const jobId = String(modal.dataset.jobId);
            hrChatHistory[jobId] = hrChatHistory[jobId] || [];
            hrChatHistory[jobId].push({ from, text, ts: Date.now() });
            saveHRHistory();
        }
    } catch (e) { /* ignore persistence errors */ }
}

function sendMessageToHR(jobId) {
    const input = document.getElementById('hrMessageInput');
    if (!input) return;
    const msg = (input.value || '').trim();
    if (!msg) return;
    appendHRMessage(msg, 'user');
    input.value = '';
    // simulate HR reply
    setTimeout(() => simulateHRReply(jobId, msg), 800 + Math.random()*1200);
}

function simulateHRReply(jobId, userMsg) {
    const job = jobs.find(j => j.id === jobId);
    if (!job) return;

    // Normalize message
    const msg = String(userMsg || '').trim();
    const lower = msg.toLowerCase();
    const contains = (tokens) => tokens.some(t => lower.includes(t));

    let reply = '';

    // Direct answers based on detected intent
    if (contains(['salary', 'ctc', 'package', 'pay'])) {
        reply = job.salary ? `The listed salary for this role is ${job.salary}.` : 'Salary details are listed on the job posting — please check the job details or ask for specifics.';
    } else if (contains(['interview', 'timeline', 'when', 'schedule', 'interview date', 'time'])) {
        reply = `Interviews are being scheduled over the next 1-3 weeks. We typically contact shortlisted candidates within ${job.postedDays || 'a few'} days.`; 
    } else if (contains(['responsibil', 'role', 'what will i', 'job responsibility', 'responsibilities'])) {
        // summarize description (first sentence)
        const d = String(job.description || 'Responsibilities will be shared during the interview stage.');
        const firstSentence = d.split(/[\.\!\?]\s/)[0];
        reply = `Primary responsibilities: ${firstSentence}. For full details see the job description.`;
    } else if (contains(['skill', 'skills', 'tech', 'stack', 'technology', 'requirement'])) {
        reply = job.skills && job.skills.length ? `Key skills for this role: ${job.skills.join(', ')}.` : 'Please see the job listing for required skills.';
    } else if (contains(['location', 'remote', 'work from home', 'wfh', 'onsite'])) {
        reply = `This role is based in ${job.location || 'the listed location'}. If remote work is possible, it will be mentioned in the posting or discussed during interview.`;
    } else if (contains(['apply', 'cv', 'resume', 'how to apply', 'application'])) {
        reply = `To apply, click the Apply button on the job card and upload your CV. Make sure to include links to relevant projects or repositories.`;
    } else if (contains(['experience', 'years', 'fresher', 'experienced'])) {
        reply = `We welcome both freshers and experienced candidates depending on the role. Please indicate your years of experience in the application form.`;
    } else if (contains(['benefit', 'perk', 'perks', 'benefits'])) {
        reply = `Benefits and perks are communicated by the company during the interview process. Typical perks include health insurance, performance bonuses, and learning budgets.`;
    } else {
        // try to answer if the user asked about a specific technology that's in the job skills
        const foundSkill = (job.skills || []).find(s => lower.includes(s.toLowerCase()));
        if (foundSkill) {
            reply = `Yes — experience with ${foundSkill} is relevant for this role. If you have projects or examples using ${foundSkill}, please share them when applying.`;
        } else if (msg.endsWith('?') || contains(['how', 'what', 'why', 'where'])) {
            // generic helpful fallback
            reply = `Thanks for the question about the ${job.title}. Could you please clarify which aspect you'd like to know more about — responsibilities, interview process, required skills, or salary?`;
        } else {
            // conversational fallback
            const replies = [
                `Thanks for reaching out about the ${job.title}. The position is active — please share your CV via the Apply button.`,
                `Please share any specific questions about responsibilities or tech stack and I'll answer.`,
                `If you have projects or GitHub links, please include them when you apply — that helps us evaluate faster.`
            ];
            reply = replies[Math.floor(Math.random()*replies.length)];
        }
    }

    appendHRMessage(reply, 'hr');
}

// On init, load persisted state
function restoreStateOnLoad() {
    loadUploadedProofs();
    loadHRHistory();
    loadTrainingState();
    loadInterviewHistory();
    // load selected degree (if any) and ensure UI element exists
    try { loadSelectedDegree(); ensureProfileDegreeUI(); } catch (e) {}
}

// ---------------- Training / Courses (catalog, assessment, enrollments) ----------------
// Sample courses (industry-aligned, with partner companies for guaranteed internships)
const courses = [
    {
        id: 'c101',
        title: 'Frontend Engineering Bootcamp',
        skills: ['HTML', 'CSS', 'JavaScript', 'React', 'TypeScript'],
        durationWeeks: 8,
        mode: 'Mentor-led (Online)',
        projects: ['Product Landing Page', 'SPA with React & Routing', 'Portfolio'],
        mentor: 'Neha Kapoor',
        partnerCompanies: ['AppInnovate', 'Infosys India'],
        internshipRole: 'Frontend Intern'
    },
    {
        id: 'c102',
        title: 'Data Analytics FastTrack',
        skills: ['Excel', 'SQL', 'Power BI', 'Python'],
        durationWeeks: 6,
        mode: 'Mentor-led (Hybrid)',
        projects: ['Sales Dashboard', 'ETL Demo', 'Case Study'],
        mentor: 'Arun Bhat',
        partnerCompanies: ['Analytics Vision', 'FinServe Solutions'],
        internshipRole: 'Data Analyst Intern'
    },
    {
        id: 'c103',
        title: 'Cloud & DevOps Essentials',
        skills: ['AWS', 'Docker', 'Kubernetes'],
        durationWeeks: 10,
        mode: 'Mentor-led (Online)',
        projects: ['Containerized App', 'CI/CD Pipeline'],
        mentor: 'Priya Singh',
        partnerCompanies: ['CloudTech Solutions', 'CodeMasters'],
        internshipRole: 'DevOps Intern'
    }
    ,
    {
        id: 'c104',
        title: 'AI / ML Engineer Bootcamp',
        skills: ['Python', 'Machine Learning', 'TensorFlow', 'Data Processing'],
        durationWeeks: 12,
        mode: 'Mentor-led (Online)',
        projects: ['ML model end-to-end', 'Model deployment'],
        mentor: 'Dr. Sameer Rao',
        partnerCompanies: ['Accenture', 'Analytics Vision'],
        internshipRole: 'ML Intern'
    },
    {
        id: 'c105',
        title: 'Fullstack Developer Immersive',
        skills: ['JavaScript', 'Node.js', 'React', 'Databases'],
        durationWeeks: 10,
        mode: 'Mentor-led (Hybrid)',
        projects: ['Fullstack App', 'API & Auth', 'Deployment'],
        mentor: 'Karan Mehta',
        partnerCompanies: ['CodeMasters', 'AppInnovate'],
        internshipRole: 'Fullstack Intern'
    },
    {
        id: 'c106',
        title: 'Cybersecurity Practitioner',
        skills: ['Network Security', 'Ethical Hacking', 'SIEM', 'Forensics'],
        durationWeeks: 8,
        mode: 'Mentor-led (Online)',
        projects: ['Vulnerability Assessment', 'CTF-style lab'],
        mentor: 'Ritu Verma',
        partnerCompanies: ['SecureNet'],
        internshipRole: 'Security Analyst Intern'
    },
    {
        id: 'c107',
        title: 'Product Management Sprint',
        skills: ['Product Strategy', 'Roadmapping', 'Analytics', 'Stakeholder Communication'],
        durationWeeks: 6,
        mode: 'Mentor-led (Online)',
        projects: ['Product Spec & Roadmap', 'Go-to-market plan'],
        mentor: 'Priyanka Rao',
        partnerCompanies: ['Microsoft ', 'FinServe Solutions'],
        internshipRole: 'Product Intern'
    },
    {
        id: 'c108',
        title: 'Mobile App Development (React Native & Flutter)',
        skills: ['React Native', 'Flutter', 'iOS', 'Android'],
        durationWeeks: 8,
        mode: 'Mentor-led (Online)',
        projects: ['Cross-platform App', 'Store Release Pipeline'],
        mentor: 'Ankit Joshi',
        partnerCompanies: ['AppInnovate'],
        internshipRole: 'Mobile Dev Intern'
    }
];

// trainingState persisted shape:
// { enrollments: { courseId: { progress: 0-100, enrolledAt, completed, certificateDataUrl, internshipOffer: {company, role, startDate, status} } }, assessments: { lastAssessment: { goal, recommended: [...] } } }
let trainingState = { enrollments: {}, assessments: {} };

function saveTrainingState() {
    try {
        localStorage.setItem(STORAGE_KEYS.TRAINING, JSON.stringify(trainingState));
    } catch (e) { console.warn('Could not save training state', e); }
}

function loadTrainingState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.TRAINING);
        if (!raw) return;
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') trainingState = obj;
    } catch (e) { console.warn('Could not load training state', e); }
}

function renderTrainingPage() {
    const container = document.getElementById('courseCatalog');
    if (!container) return;
    const q = (document.getElementById('courseSearchInput') || { value: '' }).value.trim().toLowerCase();
    container.innerHTML = '';

    // If user selected a degree, show a small recommended courses strip
    if (userDegree) {
        try {
            const recIds = DEGREE_TO_COURSES[userDegree] || [];
            const rec = recIds.map(id => courses.find(c => c.id === id)).filter(Boolean);
            if (rec && rec.length) {
                const recWrap = document.createElement('div');
                recWrap.className = 'stat-card';
                recWrap.style.marginBottom = '12px';
                recWrap.innerHTML = `<h3>Recommended training for your degree (${userDegree.toUpperCase()})</h3><div style="display:flex;gap:8px;flex-wrap:wrap" id="recommendedCourses"></div>`;
                container.appendChild(recWrap);
                const recContainer = recWrap.querySelector('#recommendedCourses');
                rec.forEach(c => {
                    const el = document.createElement('div');
                    el.className = 'job-card';
                    el.style.minWidth = '220px';
                    el.style.flex = '0 0 auto';
                    el.innerHTML = `
                        <div style="padding:8px">
                            <strong>${escapeHtml(c.title)}</strong>
                            <div style="font-size:0.9rem;color:#9ca3af">${escapeHtml(c.mentor)} • ${c.durationWeeks} wks</div>
                            <div style="margin-top:8px"><button class="btn btn-outline" onclick="openCourseDetails('${c.id}')">View & Enroll</button></div>
                        </div>
                    `;
                    recContainer.appendChild(el);
                });
            }
        } catch (e) { /* ignore */ }
    }

    const list = courses.filter(c => {
        if (!q) return true;
        const hay = (c.title + ' ' + c.skills.join(' ') + ' ' + c.mentor).toLowerCase();
        return hay.includes(q);
    });

    if (!list.length) {
        container.innerHTML = '<div class="stat-card">No courses found. Try a different search.</div>';
        return;
    }

    list.forEach(c => {
        const card = document.createElement('div');
        card.className = 'job-card';
        card.innerHTML = `
            <div class="job-header">
                <div class="job-logo"><i class="fas fa-chalkboard-teacher"></i></div>
                <div class="job-details">
                    <div class="job-title-row">
                        <div>
                            <div class="job-title">${escapeHtml(c.title)}</div>
                            <div class="job-company">Mentor: ${escapeHtml(c.mentor)} • ${c.mode}</div>
                        </div>
                        <div class="match-badge match-medium">${c.durationWeeks} wks</div>
                    </div>
                    <div class="job-skills">${c.skills.map(s => `<span class="job-skill">${escapeHtml(s)}</span>`).join('')}</div>
                    <div class="job-description">Projects: ${escapeHtml(c.projects.join(', '))}</div>
                    <div class="job-actions">
                        <button class="btn btn-primary" onclick="openCourseDetails('${c.id}')">Details & Enroll</button>
                    </div>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

function openCourseDetails(courseId) {
    const course = courses.find(c => c.id === courseId);
    if (!course) return;
    const enrolled = trainingState.enrollments && trainingState.enrollments[courseId];
    const modalHTML = `
        <div id="courseDetailsModal" class="modal-overlay">
            <div class="modal-content" style="max-width:800px;">
                <div class="modal-header">
                    <h2>${escapeHtml(course.title)}</h2>
                    <button class="modal-close" onclick="closeCourseDetails()">&times;</button>
                </div>
                <div class="modal-body">
                    <p><strong>Mentor:</strong> ${escapeHtml(course.mentor)} • <strong>Mode:</strong> ${escapeHtml(course.mode)} • <strong>Duration:</strong> ${course.durationWeeks} weeks</p>
                    <p><strong>Skills covered:</strong> ${course.skills.join(', ')}</p>
                    <p><strong>Projects:</strong> ${course.projects.join(', ')}</p>
                    <p><strong>Internship partners:</strong> ${course.partnerCompanies.join(', ')}</p>
                    ${enrolled ? `<div style="margin-top:12px;color:#c7f9cc">You are enrolled. Progress: ${enrolled.progress || 0}%</div>` : ''}
                </div>
                <div class="modal-footer">
                    <button class="btn btn-outline" onclick="closeCourseDetails()">Close</button>
                    ${enrolled ? `<button class="btn btn-primary" onclick="navigateTo('trainingDashboard');document.getElementById('dashboardRoleSelect').value='student';renderTrainingDashboard();closeCourseDetails();">Go to My Dashboard</button>` : `<button class="btn btn-primary" onclick="enrollCourse('${courseId}')">Enroll & Start</button>`}
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function closeCourseDetails() { const m = document.getElementById('courseDetailsModal'); if (m) m.remove(); }

function enrollCourse(courseId) {
    if (!trainingState.enrollments) trainingState.enrollments = {};
    if (!trainingState.enrollments[courseId]) {
        trainingState.enrollments[courseId] = { progress: 0, enrolledAt: Date.now(), completed: false };
        saveTrainingState();
        alert('Enrolled successfully. Weekly mentor check-ins will guide you.');
    }
    closeCourseDetails();
    navigateTo('trainingDashboard');
    document.getElementById('dashboardRoleSelect').value = 'student';
    renderTrainingDashboard();
}

function updateProgress(courseId, increment = 10) {
    const e = trainingState.enrollments && trainingState.enrollments[courseId];
    if (!e) return;
    e.progress = Math.min(100, (e.progress || 0) + increment);
    if (e.progress >= 100 && !e.completed) {
        e.completed = true;
        // generate certificate and internship offer
        const course = courses.find(c => c.id === courseId) || { title: 'Course' };
        const name = ((document.getElementById('firstNameInput')||{}).value || '') + ' ' + ((document.getElementById('lastNameInput')||{}).value || '');
        e.certificateDataUrl = generateCertificateDataUrl(course.title, name || 'Learner');
        // pick first partner for internship
        const partner = (course.partnerCompanies && course.partnerCompanies[0]) || 'Partner Company';
        const start = new Date(); start.setDate(start.getDate() + 14);
        e.internshipOffer = { company: partner, role: course.internshipRole || (course.title + ' Intern'), startDate: start.toISOString().slice(0,10), status: 'offered' };
        alert(`Congratulations — you completed ${course.title}! Certificate issued and internship offer generated with ${partner}.`);
    }
    saveTrainingState();
    renderTrainingDashboard();
}

function generateCertificateDataUrl(courseTitle, studentName) {
    // create a simple text-based certificate as data URI (could be replaced by real PDF generation server-side)
    const text = `Certificate of Completion\n\nThis certifies that ${studentName} has successfully completed the course: ${courseTitle}.\nDate: ${new Date().toLocaleDateString()}`;
    const b64 = btoa(unescape(encodeURIComponent(text)));
    return `data:text/plain;base64,${b64}`;
}

function runSkillAssessment() {
    const goal = (document.getElementById('careerGoalInput') || {}).value || '';
    const profileSkills = (skills || []).map(s => s.toLowerCase());
    const resultEl = document.getElementById('assessmentResult');
    if (!goal.trim()) { if (resultEl) resultEl.textContent = 'Please enter a career goal to get personalized recommendations.'; return; }

    // Derive target skills from job listings that match the goal text. Fallback to top course skills.
    const goalTerms = goal.toLowerCase().split(/\s+/).filter(Boolean);
    const matchedJobs = (jobs || []).filter(job => goalTerms.some(t => (`${job.title} ${job.description} ${job.skills.join(' ')}`).toLowerCase().includes(t)));
    let targetSkills = [];
    if (matchedJobs.length) {
        targetSkills = Array.from(new Set(matchedJobs.flatMap(j => (j.skills || []).map(s => s.toLowerCase()))));
    } else {
        // fallback: use skills from the courses that best match by missing skills
        const fallback = (courses || []).slice().sort((a,b) => {
            const am = a.skills.filter(s => !profileSkills.includes(s.toLowerCase())).length;
            const bm = b.skills.filter(s => !profileSkills.includes(s.toLowerCase())).length;
            return am - bm;
        });
        if (fallback.length) targetSkills = (fallback[0].skills || []).map(s => s.toLowerCase());
    }

    // Compute missing skills relative to profile
    const missing = targetSkills.filter(s => !profileSkills.includes(s));

    // Greedy roadmap: pick courses that cover the most remaining missing skills, shortest duration tie-breaker
    const remaining = new Set(missing);
    const available = (courses || []).map(c => ({ ...c, skillsLower: (c.skills || []).map(s => s.toLowerCase()) }));
    const roadmap = [];
    let weekCursor = 1;

    while (remaining.size > 0) {
        let best = null;
        let bestCover = [];
        for (const c of available) {
            const cover = c.skillsLower.filter(s => remaining.has(s));
            if (!cover.length) continue;
            if (!best || cover.length > bestCover.length || (cover.length === bestCover.length && c.durationWeeks < best.durationWeeks)) {
                best = c;
                bestCover = cover;
            }
        }
        if (!best) break; // nothing covers remaining skills

        roadmap.push({
            id: best.id,
            title: best.title,
            weeks: best.durationWeeks,
            projects: best.projects || [],
            mentor: best.mentor || '',
            partnerCompanies: best.partnerCompanies || [],
            internshipRole: best.internshipRole || '',
            covers: bestCover,
            startWeek: weekCursor,
            endWeek: weekCursor + best.durationWeeks - 1
        });

        // advance cursor and remove used course and covered skills
        weekCursor += best.durationWeeks;
        bestCover.forEach(s => remaining.delete(s));
        const idx = available.findIndex(x => x.id === best.id);
        if (idx >= 0) available.splice(idx, 1);
    }

    // If skills still remain, suggest top 2 additional elective courses by overlap with targetSkills
    if (remaining.size > 0) {
        const remArr = Array.from(remaining);
        const electiveCandidates = (available || []).map(c => {
            const overlap = c.skillsLower.filter(s => remArr.includes(s));
            const score = overlap.length;
            return { c, overlap, score };
        }).filter(x => x.score > 0).sort((a,b) => b.score - a.score || a.c.durationWeeks - b.c.durationWeeks);
        electiveCandidates.slice(0,2).forEach(ec => {
            roadmap.push({ id: ec.c.id, title: ec.c.title, weeks: ec.c.durationWeeks, projects: ec.c.projects || [], mentor: ec.c.mentor, partnerCompanies: ec.c.partnerCompanies || [], internshipRole: ec.c.internshipRole || '', covers: ec.overlap, startWeek: weekCursor, endWeek: weekCursor + ec.c.durationWeeks - 1 });
            weekCursor += ec.c.durationWeeks;
        });
    }

    const totalWeeks = Math.max(0, weekCursor - 1);

    trainingState.assessments = trainingState.assessments || {};
    trainingState.assessments.lastAssessment = {
        goal: goal,
        targetSkills: targetSkills,
        missingAtStart: missing,
        roadmap: roadmap,
        totalWeeks: totalWeeks,
        remainingSkills: Array.from(remaining)
    };
    saveTrainingState();

    if (resultEl) {
        if (!roadmap.length) {
            resultEl.innerHTML = `<strong>No clear training roadmap found</strong><div style="margin-top:8px">Based on your profile, consider browsing courses and starting with a foundational track.</div>`;
        } else {
            // ensure milestones storage exists for this assessment
            trainingState.assessments = trainingState.assessments || {};
            trainingState.assessments.lastAssessment = trainingState.assessments.lastAssessment || {};
            trainingState.assessments.lastAssessment.milestonesCompleted = trainingState.assessments.lastAssessment.milestonesCompleted || {};

            // initialize per-course milestone arrays if missing
            roadmap.forEach(step => {
                const pid = step.id;
                const projCount = (step.projects || []).length;
                if (!trainingState.assessments.lastAssessment.milestonesCompleted[pid]) {
                    trainingState.assessments.lastAssessment.milestonesCompleted[pid] = Array(projCount).fill(false);
                } else {
                    // if stored length mismatches, normalize
                    const arr = trainingState.assessments.lastAssessment.milestonesCompleted[pid];
                    if (arr.length < projCount) {
                        trainingState.assessments.lastAssessment.milestonesCompleted[pid] = arr.concat(Array(projCount - arr.length).fill(false));
                    } else if (arr.length > projCount) {
                        trainingState.assessments.lastAssessment.milestonesCompleted[pid] = arr.slice(0, projCount);
                    }
                }
            });
            saveTrainingState();

            const rows = roadmap.map(step => {
                const projHtml = (step.projects || []).map((p, mi) => {
                    const checked = trainingState.assessments.lastAssessment.milestonesCompleted[step.id] && trainingState.assessments.lastAssessment.milestonesCompleted[step.id][mi] ? 'checked' : '';
                    return `<div style="margin-top:6px"><label style="cursor:pointer"><input id="ms_${step.id}_${mi}" type="checkbox" ${checked} onclick="toggleMilestone('${step.id}', ${mi})"> ${escapeHtml(p)}</label></div>`;
                }).join('');

                return `
                    <li style="margin-bottom:12px;padding:8px;background:rgba(255,255,255,0.02);border-radius:8px">
                        <div style="display:flex;justify-content:space-between;align-items:flex-start">
                            <div style="max-width:78%">
                                <strong>${escapeHtml(step.title)}</strong> — ${step.weeks} wk(s) (weeks ${step.startWeek}–${step.endWeek})<br>
                                <small>Mentor: ${escapeHtml(step.mentor || '')}</small><br>
                                <small>Covers: ${(step.covers || []).map(s => escapeHtml(s)).join(', ')}</small>
                                <div style="margin-top:8px"><em>Projects / Milestones:</em>${projHtml}</div>
                            </div>
                            <div style="text-align:right">
                                <div style="margin-bottom:8px">Partner: ${(step.partnerCompanies||[]).join(', ')}</div>
                                <div><button class="btn btn-outline" onclick="openCourseDetails('${step.id}')">View & Enroll</button></div>
                            </div>
                        </div>
                    </li>
                `;
            }).join('');

            resultEl.innerHTML = `<strong>Personalized roadmap for: ${escapeHtml(goal)}</strong>
                <div style="margin-top:8px">Estimated timeline: <strong>${totalWeeks} week(s)</strong></div>
                <ol style="margin-top:8px;list-style:decimal;padding-left:1.25rem">${rows}</ol>
                ${trainingState.assessments.lastAssessment.remainingSkills && trainingState.assessments.lastAssessment.remainingSkills.length ? `<div style="margin-top:8px;color:#f59e0b">Remaining skills not covered: ${trainingState.assessments.lastAssessment.remainingSkills.join(', ')}</div>` : ''}
            `;
        }
    }

    // refresh course list to surface relevant courses
    renderTrainingPage();
}

function renderTrainingDashboard() {
    const container = document.getElementById('dashboardContent');
    if (!container) return;
    const role = (document.getElementById('dashboardRoleSelect') || { value: 'student' }).value;
    container.innerHTML = '';

    if (role === 'student') {
        const studentPanel = document.createElement('div');
        studentPanel.innerHTML = '<h3>My Enrollments</h3>';
        const list = document.createElement('div');
        list.style.display = 'grid';
        list.style.gap = '12px';
        const ids = Object.keys(trainingState.enrollments || {});
        if (!ids.length) {
            list.innerHTML = '<div class="stat-card">You have no active enrollments. Browse courses in Training.</div>';
        } else {
            ids.forEach(cid => {
                const en = trainingState.enrollments[cid];
                const course = courses.find(c => c.id === cid) || { title: cid };
                const card = document.createElement('div');
                card.className = 'job-card';
                card.innerHTML = `
                    <div style="padding:12px">
                        <div style="display:flex;justify-content:space-between;align-items:center">
                            <div><strong>${escapeHtml(course.title)}</strong><div style="color:#9ca3af">Mentor: ${escapeHtml(course.mentor)}</div></div>
                            <div style="text-align:right">Progress: ${en.progress || 0}%</div>
                        </div>
                        <div style="margin-top:8px">${en.completed ? `<a class="btn btn-outline" href="${en.certificateDataUrl}" download="certificate.txt">Download Certificate</a> <span style="margin-left:8px">Internship: ${en.internshipOffer ? en.internshipOffer.company + ' (' + en.internshipOffer.status + ')' : 'Pending'}</span>` : `<button class="btn btn-primary" onclick="updateProgress('${cid}',20)">Mark Weekly Progress +20%</button>`}</div>
                    </div>
                `;
                list.appendChild(card);
            });
        }
        studentPanel.appendChild(list);
        container.appendChild(studentPanel);
    } else if (role === 'trainer') {
        const trainerPanel = document.createElement('div');
        trainerPanel.innerHTML = '<h3>Trainer View — Enrollments</h3>';
        const table = document.createElement('div');
        table.style.display = 'grid';
        table.style.gap = '10px';
        courses.forEach(course => {
            const enrollKeys = Object.keys(trainingState.enrollments || {}).filter(k => k === course.id);
            const card = document.createElement('div');
            card.className = 'job-card';
            card.innerHTML = `<div style="padding:12px"><strong>${escapeHtml(course.title)}</strong> — Enrolled: ${enrollKeys.length}</div>`;
            // list enrolled students (local only)
            if (enrollKeys.length) {
                const ul = document.createElement('div');
                ul.style.padding = '8px';
                enrollKeys.forEach(k => {
                    const en = trainingState.enrollments[k];
                    const name = ((document.getElementById('firstNameInput')||{}).value || '') + ' ' + ((document.getElementById('lastNameInput')||{}).value || '');
                    const entry = document.createElement('div');
                    entry.textContent = `${name || 'Learner'} — ${en.progress || 0}% — ${en.completed ? 'Completed' : 'In progress'}`;
                    ul.appendChild(entry);
                });
                card.appendChild(ul);
            }
            table.appendChild(card);
        });
        trainerPanel.appendChild(table);
        container.appendChild(trainerPanel);
    } else if (role === 'recruiter') {
        const recPanel = document.createElement('div');
        recPanel.innerHTML = '<h3>Recruiter View — Internship Offers</h3>';
        const list = document.createElement('div');
        list.style.display = 'grid';
        list.style.gap = '10px';
        Object.keys(trainingState.enrollments || {}).forEach(cid => {
            const en = trainingState.enrollments[cid];
            if (en.internshipOffer) {
                const item = document.createElement('div');
                item.className = 'job-card';
                item.innerHTML = `<div style="padding:12px"><strong>${escapeHtml(courses.find(c=>c.id===cid)?.title||cid)}</strong><div>Offer: ${escapeHtml(en.internshipOffer.company)} — Role: ${escapeHtml(en.internshipOffer.role)} — Start: ${escapeHtml(en.internshipOffer.startDate)}</div><div style="margin-top:8px"><button class="btn btn-primary" onclick="markInternshipPlaced('${cid}')">Mark as Placed</button></div></div>`;
                list.appendChild(item);
            }
        });
        if (!list.childElementCount) list.innerHTML = '<div class="stat-card">No internship offers available yet.</div>';
        recPanel.appendChild(list);
        container.appendChild(recPanel);
    }
}

function markInternshipPlaced(courseId) {
    const e = trainingState.enrollments && trainingState.enrollments[courseId];
    if (!e || !e.internshipOffer) return;
    e.internshipOffer.status = 'placed';
    saveTrainingState();
    renderTrainingDashboard();
}


// Job Application Modal
function openJobApplication(jobId) {
    const job = jobs.find(j => j.id === jobId);
    if (!job) return;

    // Create modal HTML
    const modalHTML = `
        <div id="jobApplicationModal" class="modal-overlay">
            <div class="modal-content">
                <div class="modal-header">
                    <h2>Apply for ${job.title}</h2>
                    <button class="modal-close" onclick="closeJobApplicationModal()">&times;</button>
                </div>
                <div class="modal-body">
                    <form id="jobApplicationForm">
                        <div class="form-group">
                            <label>Are you a Fresher or Experienced?</label>
                            <div class="radio-group">
                                <label><input type="radio" name="experience" value="fresher" checked> Fresher</label>
                                <label><input type="radio" name="experience" value="experienced"> Experienced</label>
                            </div>
                        </div>

                        <div class="form-group" id="experienceYearsGroup" style="display: none;">
                            <label>Years of Experience</label>
                            <select name="experienceYears">
                                <option value="">Select years</option>
                                <option value="1">1 year</option>
                                <option value="2">2 years</option>
                                <option value="3">3 years</option>
                                <option value="4">4 years</option>
                                <option value="5+">5+ years</option>
                            </select>
                        </div>

                                <div class="form-group">
                                    <label>Current Location</label>
                                    <input type="text" name="location" placeholder="City, State" required>
                                </div>

                                <div class="form-group">
                                    <label>Highest Degree</label>
                                    <select name="degree" id="degreeSelect">
                                        <option value="">Select degree (optional)</option>
                                        <option value="btech">B.E / B.Tech</option>
                                        <option value="mtech">M.E / M.Tech</option>
                                        <option value="bsc">BSc</option>
                                        <option value="bcom">BCom</option>
                                        <option value="mba">MBA</option>
                                        <option value="ba">BA</option>
                                        <option value="msc">MSc</option>
                                        <option value="other">Other</option>
                                    </select>
                                </div>

                        <div class="form-group">
                            <label>Expected Salary (LPA)</label>
                            <input type="number" name="expectedSalary" placeholder="e.g., 6" min="1" required>
                        </div>

                        <div class="form-group">
                            <label>Why are you interested in this role?</label>
                            <textarea name="interest" rows="3" placeholder="Tell us why this role interests you..." required></textarea>
                        </div>

                        <div class="form-group">
                            <label>Additional Questions</label>
                            <textarea name="additionalInfo" rows="2" placeholder="Any additional information you'd like to share..."></textarea>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-outline" onclick="closeJobApplicationModal()">Cancel</button>
                    <button class="btn btn-primary" onclick="submitJobApplication(${jobId})">Submit Application</button>
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    // Add event listener for experience radio buttons
    document.querySelectorAll('input[name="experience"]').forEach(radio => {
        radio.addEventListener('change', function() {
            const experienceYearsGroup = document.getElementById('experienceYearsGroup');
            if (this.value === 'experienced') {
                experienceYearsGroup.style.display = 'block';
            } else {
                experienceYearsGroup.style.display = 'none';
            }
        });
    });
}

function closeJobApplicationModal() {
    const modal = document.getElementById('jobApplicationModal');
    if (modal) {
        modal.remove();
    }
}

function submitJobApplication(jobId) {
    const form = document.getElementById('jobApplicationForm');
    const formData = new FormData(form);

    // Basic validation
    const requiredFields = ['location', 'expectedSalary', 'interest'];
    let isValid = true;

    requiredFields.forEach(field => {
        const element = form.elements[field];
        if (!element.value.trim()) {
            element.style.borderColor = '#ef4444';
            isValid = false;
        } else {
            element.style.borderColor = '#d1d5db';
        }
    });

    if (!isValid) {
        alert('Please fill in all required fields.');
        return;
    }

    // Check experience validation
    const experience = form.elements['experience'].value;
    if (experience === 'experienced' && !form.elements['experienceYears'].value) {
        alert('Please select your years of experience.');
        return;
    }

    // Gather degree and do simple IT-role eligibility note for non-technical graduates
    const degree = (form.elements['degree'] && (form.elements['degree'].value || '').trim()) || '';
    const normalizeDegree = (d) => String(d || '').replace(/\./g, '').replace(/\s+/g, '').toLowerCase();
    const degNorm = normalizeDegree(degree);
    const nonTechSet = new Set(['bsc','bcom','mba','mtech','ba','msc']);

    function isITJob(job) {
        if (!job) return false;
        const techTerms = ['developer','engineer','data','devops','fullstack','backend','frontend','mobile','cyber','security','cloud','machine','ml','ai','python','node','react','angular','vue','aws','docker','kubernetes','sql','mongodb','tensorflow'];
        const hay = ((job.title || '') + ' ' + (job.description || '') + ' ' + (job.skills || []).join(' ')).toLowerCase();
        return techTerms.some(t => hay.includes(t));
    }

    if (isITJob(job) && degNorm && nonTechSet.has(degNorm)) {
        alert('Application submitted successfully! Note: You have selected a non-technical degree (' + degree + '). For IT roles we recommend emphasising relevant technical skills, projects, or certifications in your profile. Your application will still be considered.');
    } else {
        alert('Application submitted successfully! We will review your application and get back to you soon.');
    }
    closeJobApplicationModal();
}

// Job Details Modal
function viewJobDetails(jobId) {
    const job = jobs.find(j => j.id === jobId);
    if (!job) return;

    const modalHTML = `
        <div id="jobDetailsModal" class="modal-overlay">
            <div class="modal-content">
                <div class="modal-header">
                    <h2>${job.title}</h2>
                    <button class="modal-close" onclick="closeJobDetailsModal()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="job-detail-section">
                        <h3>Company Information</h3>
                        <p><strong>Company:</strong> ${job.company}</p>
                        <p><strong>Location:</strong> ${job.location}</p>
                        <p><strong>Salary:</strong> ${job.salary}</p>
                        <p><strong>Type:</strong> ${job.type}</p>
                    </div>

                    <div class="job-detail-section">
                        <h3>Job Description</h3>
                        <p>${job.description}</p>
                    </div>

                    <div class="job-detail-section">
                        <h3>Required Skills</h3>
                        <div class="skills-list">
                            ${job.skills.map(skill => `<span class="job-skill">${skill}</span>`).join('')}
                        </div>
                    </div>

                    <div class="job-detail-section">
                        <h3>Match Information</h3>
                        <p><strong>Your Match Score:</strong> ${job.matchScore}%</p>
                        <p><strong>Posted:</strong> ${job.postedDays} days ago</p>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-outline" onclick="closeJobDetailsModal()">Close</button>
                    <button class="btn btn-primary" onclick="openJobApplication(${jobId})">Apply Now</button>
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function closeJobDetailsModal() {
    const modal = document.getElementById('jobDetailsModal');
    if (modal) {
        modal.remove();
    }
}

// Mock Interview
function startInterview(mode) {
    const modalHTML = `
        <div id="interviewModal" class="modal-overlay">
            <div class="modal-content interview-modal">
                <div class="modal-header">
                    <h2>AI Mock Interview - ${mode.charAt(0).toUpperCase() + mode.slice(1)} Mode</h2>
                    <button class="modal-close" onclick="closeInterviewModal()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="interview-setup">
                        <div class="interview-info">
                            <h3>Interview Preparation</h3>
                            <p>Get ready for your AI-powered mock interview. We'll ask you industry-standard questions and provide instant feedback.</p>

                            <div class="interview-features">
                                <div class="feature">
                                    <i class="fas fa-brain"></i>
                                    <span>AI-Generated Questions</span>
                                </div>
                                <div class="feature">
                                    <i class="fas fa-chart-line"></i>
                                    <span>Real-time Feedback</span>
                                </div>
                                <div class="feature">
                                    <i class="fas fa-trophy"></i>
                                    <span>Performance Analysis</span>
                                </div>
                            </div>
                        </div>

                        <div class="interview-controls">
                            <button class="btn btn-primary" id="startInterviewBtn">
                                <i class="fas fa-play"></i>
                                Start Interview
                            </button>
                            <p class="interview-note">Interview duration: ~5-10 minutes (demo)</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    document.getElementById('startInterviewBtn').addEventListener('click', () => {
        // sample questions; in production, fetch personalized questions from backend
        const questions = [
            { text: 'Tell me about yourself and your most relevant project.', keywords: ['project', 'react', 'built', 'led'] },
            { text: 'Why do you want this role and what makes you a good fit?', keywords: ['fit', 'role', 'skills', 'team'] },
            { text: 'Describe a challenging technical problem you solved.', keywords: ['challenge', 'problem', 'solution', 'debug'] },
            { text: 'How do you stay up-to-date with industry trends?', keywords: ['learn', 'courses', 'reading', 'practice'] },
            { text: 'Where do you see yourself in 2-3 years?', keywords: ['growth', 'lead', 'specialize', 'contribute'] }
        ];

        // remove setup and start interactive interview
        const modal = document.getElementById('interviewModal');
        if (modal) modal.remove();
        beginInterview(mode, questions);
    });
}

function closeInterviewModal() {
    const modal = document.getElementById('interviewModal');
    if (modal) modal.remove();
}

function scoreAnswer(answer, question) {
    const text = (answer || '').toLowerCase();
    const words = text.split(/\s+/).filter(Boolean).length;
    // keyword matching
    let matches = 0;
    if (question.keywords && question.keywords.length) {
        question.keywords.forEach(k => { if (text.includes(k.toLowerCase())) matches++; });
    }
    const keywordScore = question.keywords && question.keywords.length ? (matches / question.keywords.length) * 60 : 0;
    const lengthScore = Math.min(40, (words / 30) * 40); // reward more complete answers
    const total = Math.round(keywordScore + lengthScore);
    let feedback = '';
    if (total >= 80) feedback = 'Excellent — clear, on-topic and detailed.';
    else if (total >= 60) feedback = 'Good — relevant but can add more specifics.';
    else if (total >= 35) feedback = 'Fair — try to include concrete examples and keywords.';
    else feedback = 'Weak — expand your answer with examples and results.';
    return { score: total, matches, words, feedback };
}

function beginInterview(mode, questions) {
    // interactive modal
    let current = 0;
    const results = [];

    const modalHTML = `
        <div id="interviewSessionModal" class="modal-overlay">
            <div class="modal-content interview-modal">
                <div class="modal-header">
                    <h2>Interview - ${mode.charAt(0).toUpperCase() + mode.slice(1)} Mode</h2>
                    <button class="modal-close" onclick="closeInterviewSession()">&times;</button>
                </div>
                <div class="modal-body" id="interviewBody">
                    <!-- question area inserted dynamically -->
                </div>
                <div class="modal-footer">
                    <button class="btn btn-outline" id="prevAnswerBtn" style="display:none">Previous</button>
                    <button class="btn btn-primary" id="submitAnswerBtn">Submit Answer</button>
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    const interviewBody = document.getElementById('interviewBody');
    const submitBtn = document.getElementById('submitAnswerBtn');
    const prevBtn = document.getElementById('prevAnswerBtn');

    function renderQuestion() {
        const q = questions[current];
        // clear any leftover per-question audio state
        try { window._lastInterviewAudioBlob = null; window._lastInterviewAudioUrl = null; } catch (e) {}
        interviewBody.innerHTML = `
            <h3>Question ${current + 1} of ${questions.length}</h3>
            <p class="help-text">${q.text}</p>
            <div id="aiFeedbackArea"></div>
            <div id="answerArea">
                ${mode === 'audio' ? `
                    <div style="text-align:center;margin-bottom:12px">
                        <button class="btn btn-primary" id="startRecBtn"><i class="fas fa-microphone"></i> Start Recording</button>
                        <button class="btn btn-outline" id="stopRecBtn" style="display:none">Stop</button>
                        <div id="recordingIndicator" class="recording-indicator" style="display:none;margin-left:12px;">
                            <span class="recording-dot" aria-hidden="true"></span>
                            <span class="recording-text">Recording…</span>
                        </div>
                    </div>
                    <div><strong>Transcription:</strong></div>
                    <div id="transcript" style="min-height:60px;padding:8px;border:1px solid #e5e7eb;background:#fff;color:#000;border-radius:6px"></div>
                ` : `
                    <textarea id="textAnswer" rows="5" style="width:100%;padding:8px" placeholder="Type your answer here..."></textarea>
                `}
            </div>

        `;

        // If video mode, inject video UI after setting innerHTML
        if (mode === 'video') {
            const area = document.getElementById('answerArea');
            if (area) {
                const videoUI = `
                    <div style="display:flex;gap:12px;align-items:center;justify-content:center;margin-bottom:12px;flex-wrap:wrap">
                        <div style="display:flex;flex-direction:column;align-items:center;gap:8px">
                            <video id="cameraPreview" autoplay muted playsinline style="width:200px;height:150px;background:#000;border-radius:8px;object-fit:cover;border:1px solid rgba(148,163,184,0.08)"></video>
                            <div style="display:flex;gap:8px">
                                <button class="btn btn-outline" id="startCameraBtn">Start Camera</button>
                                <button class="btn btn-outline" id="stopCameraBtn" style="display:none">Stop Camera</button>
                            </div>
                        </div>
                        <div style="display:flex;flex-direction:column;align-items:center;gap:8px">
                            <video id="screenPreview" autoplay muted playsinline style="width:420px;height:300px;background:#111;border-radius:8px;object-fit:contain;border:1px solid rgba(148,163,184,0.08)"></video>
                            <div style="display:flex;gap:8px">
                                <button class="btn btn-outline" id="startScreenBtn">Share Screen</button>
                                <button class="btn btn-outline" id="stopScreenBtn" style="display:none">Stop Share</button>
                            </div>
                        </div>
                    </div>
                    <div style="text-align:center;margin-bottom:8px">
                        <button class="btn btn-primary" id="startVideoRecBtn"><i class="fas fa-video"></i> Start Recording</button>
                        <button class="btn btn-outline" id="stopVideoRecBtn" style="display:none">Stop Recording</button>
                        <div id="videoRecordingIndicator" class="recording-indicator" style="display:none;margin-left:12px;">
                            <span class="recording-dot" aria-hidden="true"></span>
                            <span class="recording-text">Recording video & screen…</span>
                        </div>
                    </div>
                    <div style="margin-top:8px"><strong>Notes / Summary (optional):</strong></div>
                    <div><textarea id="videoSummary" rows="3" style="width:100%;padding:8px;border-radius:6px" placeholder="Optional: type a short summary or highlight of your answer"></textarea></div>
                `;
                area.innerHTML = videoUI;
            }
    }

        // wire up recording if audio
    if (mode === 'audio') {
            const startRecBtn = document.getElementById('startRecBtn');
            const stopRecBtn = document.getElementById('stopRecBtn');
            const transcriptDiv = document.getElementById('transcript');

            // helper to show/hide the small recording indicator next to controls
            function setRecordingIndicator(visible) {
                try {
                    const ind = document.getElementById('recordingIndicator');
                    if (!ind) return;
                    ind.style.display = visible ? 'inline-flex' : 'none';
                } catch (e) { /* ignore */ }
            }

            let recognition;
            // continuous transcription state
            let _finalTranscript = '';
            let _interimTranscript = '';
            let _isRecording = false;
            // silence timeout in ms — allows short pauses and multiple sentences (3s)
            const SILENCE_TIMEOUT = 3000;
            let _silenceTimer = null;

            function restartSilenceTimer() {
                if (_silenceTimer) clearTimeout(_silenceTimer);
                _silenceTimer = setTimeout(() => {
                    // treat current interim as final after sustained silence
                    if (_interimTranscript) {
                        _finalTranscript = (_finalTranscript + ' ' + _interimTranscript).trim();
                        _interimTranscript = '';
                        transcriptDiv.textContent = _finalTranscript;
                    }
                    // stop recognition to conserve resources — user can press Start again if they want to continue
                    try { if (recognition && _isRecording) recognition.stop(); } catch (e) {}
                        _isRecording = false;
                        startRecBtn.style.display = 'inline-flex';
                        stopRecBtn.style.display = 'none';
                        // hide recording indicator on silence finalization
                        setRecordingIndicator(false);
                }, SILENCE_TIMEOUT);
            }

            // track media recorder fallback variables
            let mediaStream = null;
            let mediaRecorder = null;
            let audioChunks = [];
            let _lastAudioBlob = null;
            let _lastAudioUrl = null;

            if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
                const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
                recognition = new SpeechRecognition();
                recognition.lang = 'en-US';
                recognition.interimResults = true;
                recognition.continuous = true; // keep streaming until explicit stop or silence

                recognition.onresult = (event) => {
                    // Accumulate final and interim parts properly
                    let interim = '';
                    for (let i = event.resultIndex; i < event.results.length; ++i) {
                        const res = event.results[i];
                        if (res.isFinal) {
                            _finalTranscript = (_finalTranscript + ' ' + res[0].transcript).trim();
                        } else {
                            interim += res[0].transcript;
                        }
                    }
                    _interimTranscript = interim;
                    // show combined
                    transcriptDiv.textContent = (_finalTranscript + (interim ? ' ' + interim : '')).trim();
                    // restart silence timer each time we get results so small pauses don't end recording
                    restartSilenceTimer();
                };

                recognition.onerror = (e) => {
                    transcriptDiv.textContent = 'Transcription error: ' + (e && e.error ? e.error : String(e));
                };

                recognition.onend = () => {
                    // If recognition stopped but we still have interim text, finalize it
                    if (_interimTranscript) {
                        _finalTranscript = (_finalTranscript + ' ' + _interimTranscript).trim();
                        _interimTranscript = '';
                        transcriptDiv.textContent = _finalTranscript;
                    }
                    _isRecording = false;
                    // ensure UI buttons reflect stopped state
                    try { startRecBtn.style.display = 'inline-flex'; stopRecBtn.style.display = 'none'; } catch (e) {}
                    if (_silenceTimer) { clearTimeout(_silenceTimer); _silenceTimer = null; }
                    // hide the recording indicator when recognition ends
                    setRecordingIndicator(false);
                };
            } else {
                transcriptDiv.textContent = 'Speech recognition not supported in this browser. Please use Chrome desktop or type your answer instead.';
            }

            startRecBtn.onclick = async () => {
                // If SpeechRecognition is available, use it (existing flow)
                if (typeof recognition !== 'undefined' && recognition) {
                    // reset transcripts so each recording session starts fresh for this question
                    _finalTranscript = '';
                    _interimTranscript = '';
                    transcriptDiv.textContent = '';
                    try {
                        recognition.start();
                        _isRecording = true;
                        startRecBtn.style.display = 'none';
                        stopRecBtn.style.display = 'inline-flex';
                        // show recording indicator for live transcription
                        setRecordingIndicator(true);
                        restartSilenceTimer();
                    } catch (err) {
                        transcriptDiv.textContent = 'Could not start recording: ' + (err && err.message ? err.message : String(err));
                    }
                    return;
                }

                // Fallback: use MediaRecorder to capture audio when SpeechRecognition is not supported
                if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                    transcriptDiv.textContent = 'Microphone access not available in this browser. Please type your answer.';
                    return;
                }

                try {
                    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    audioChunks = [];
                    mediaRecorder = new MediaRecorder(mediaStream);
                    mediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size) audioChunks.push(e.data); };
                    mediaRecorder.onstop = () => {
                        try {
                            _lastAudioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                            _lastAudioUrl = URL.createObjectURL(_lastAudioBlob);
                            window._lastInterviewAudioBlob = _lastAudioBlob;
                            window._lastInterviewAudioUrl = _lastAudioUrl;
                            // show playback and a small manual summary box so user can add a transcript if needed
                            transcriptDiv.innerHTML = `<div style="display:flex;flex-direction:column;gap:8px"><div>Recorded audio:</div><audio controls src="${_lastAudioUrl}"></audio><div style="color:#f59e0b">Automatic transcription unavailable. You can type a short summary below (optional):</div><textarea id="audioSummary" rows="3" style="width:100%;padding:8px;border-radius:6px"></textarea></div>`;
                        } catch (err) { transcriptDiv.textContent = 'Recording saved, but could not create playback: ' + String(err); }
                        // hide recording indicator now that recording finished
                        setRecordingIndicator(false);
                        // stop tracks
                        try { mediaStream.getTracks().forEach(t => t.stop()); } catch (e) {}
                    };
                    mediaRecorder.start();
                    _isRecording = true;
                    // update UI
                    startRecBtn.style.display = 'none';
                    stopRecBtn.style.display = 'inline-flex';
                    // show indicator during fallback recording
                    setRecordingIndicator(true);
                    transcriptDiv.textContent = 'Recording...';
                } catch (err) {
                    transcriptDiv.textContent = 'Could not access microphone: ' + (err && err.message ? err.message : String(err));
                }
            };

            stopRecBtn.onclick = () => {
                // stop SpeechRecognition if present
                if (typeof recognition !== 'undefined' && recognition) {
                    try { recognition.stop(); } catch (e) {}
                    _isRecording = false;
                    startRecBtn.style.display = 'inline-flex';
                    stopRecBtn.style.display = 'none';
                    // hide recording indicator when user stops live transcription
                    setRecordingIndicator(false);
                    if (_silenceTimer) { clearTimeout(_silenceTimer); _silenceTimer = null; }
                    return;
                }

                // stop MediaRecorder if used
                try {
                    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
                    if (mediaStream) mediaStream.getTracks().forEach(t => t.stop());
                } catch (e) {}
                _isRecording = false;
                startRecBtn.style.display = 'inline-flex';
                stopRecBtn.style.display = 'none';
                // hide recording indicator when user stops fallback recording
                setRecordingIndicator(false);
                if (_silenceTimer) { clearTimeout(_silenceTimer); _silenceTimer = null; }
            };

            // expose a helper so Submit Answer can finalize any running recognition and get full transcript
            window._finalizeInterviewAudioForQuestion = function() {
                return new Promise((resolve) => {
                    // If SpeechRecognition is active, stop and wait for its onend
                    if (typeof recognition !== 'undefined' && recognition && _isRecording) {
                        const onEndOnce = () => {
                            try { recognition.removeEventListener && recognition.removeEventListener('end', onEndOnce); } catch (e) {}
                            const out = (_finalTranscript + (_interimTranscript ? ' ' + _interimTranscript : '')).trim();
                            resolve(out);
                        };
                        try { recognition.addEventListener && recognition.addEventListener('end', onEndOnce); } catch (e) {}
                        try { recognition.stop(); } catch (e) { /* ignore */ }
                        // fallback: resolve after short timeout
                        setTimeout(() => { const out = (_finalTranscript + (_interimTranscript ? ' ' + _interimTranscript : '')).trim(); resolve(out); }, 1200);
                        return;
                    }

                    // If MediaRecorder was used and a manual summary textarea exists, return its text; otherwise resolve with empty string
                    if (_lastAudioBlob || window._lastInterviewAudioBlob) {
                        const summaryEl = document.getElementById('audioSummary');
                        const manual = summaryEl ? (summaryEl.value || '').trim() : '';
                        // keep audio blob on window for later attaching to result
                        window._lastInterviewAudioBlob = _lastAudioBlob || window._lastInterviewAudioBlob || null;
                        window._lastInterviewAudioUrl = _lastAudioUrl || window._lastInterviewAudioUrl || null;
                        resolve(manual);
                        return;
                    }

                    // default: return any accumulated transcripts (could be empty)
                    const out = (_finalTranscript + (_interimTranscript ? ' ' + _interimTranscript : '')).trim();
                    resolve(out);
                });
            };
        }

        // wire up recording / camera & screen share if video mode
        if (mode === 'video') {
            const startCameraBtn = document.getElementById('startCameraBtn');
            const stopCameraBtn = document.getElementById('stopCameraBtn');
            const startScreenBtn = document.getElementById('startScreenBtn');
            const stopScreenBtn = document.getElementById('stopScreenBtn');
            const startVideoRecBtn = document.getElementById('startVideoRecBtn');
            const stopVideoRecBtn = document.getElementById('stopVideoRecBtn');
            const videoRecordingIndicator = document.getElementById('videoRecordingIndicator');
            const cameraPreview = document.getElementById('cameraPreview');
            const screenPreview = document.getElementById('screenPreview');
            const videoSummary = document.getElementById('videoSummary');
            const answerArea = document.getElementById('answerArea');

            let cameraStream = null;
            let screenStream = null;
            let combinedStream = null;
            let mediaRecorderVideo = null;
            let videoChunks = [];
            let _lastVideoBlob = null;
            let _lastVideoUrl = null;

            // simple motion detection using canvas diffs (to detect if user is present)
            let motionInterval = null;
            let lastImageData = null;
            let lowMotionCount = 0;
            const MOTION_CHECK_INTERVAL = 2000; // ms
            const MOTION_DIFF_THRESHOLD = 1500; // pixel diff threshold (heuristic)

            function showVideoWarning(msg) {
                try {
                    let el = document.getElementById('videoIntegrityWarning');
                    if (!el) {
                        el = document.createElement('div');
                        el.id = 'videoIntegrityWarning';
                        el.style.marginTop = '8px';
                        el.style.color = '#b91c1c';
                        answerArea.appendChild(el);
                    }
                    el.textContent = msg;
                } catch (e) {}
            }

            async function startCamera() {
                try {
                    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { width: 640 }, audio: true });
                    cameraPreview.srcObject = cameraStream;
                    startCameraBtn.style.display = 'none';
                    stopCameraBtn.style.display = 'inline-flex';
                    startMotionCheck();
                    // start face-expression tracking (loads models lazily)
                    try { startFaceTracking(); } catch (e) { /* non-fatal */ }
                } catch (err) {
                    showVideoWarning('Could not access camera: ' + (err && err.message ? err.message : String(err)));
                }
            }

            function stopCamera() {
                try {
                    if (cameraStream) cameraStream.getTracks().forEach(t => t.stop());
                    cameraPreview.srcObject = null;
                    cameraStream = null;
                    stopCameraBtn.style.display = 'none';
                    startCameraBtn.style.display = 'inline-flex';
                    stopMotionCheck();
                    // stop face tracking if running
                    try { stopFaceTracking(); } catch (e) { /* ignore */ }
                } catch (e) {}
            }

            async function startScreenShare() {
                try {
                    screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
                    screenPreview.srcObject = screenStream;
                    startScreenBtn.style.display = 'none';
                    stopScreenBtn.style.display = 'inline-flex';
                } catch (err) {
                    showVideoWarning('Could not start screen share: ' + (err && err.message ? err.message : String(err)));
                }
            }

            function stopScreenShare() {
                try {
                    if (screenStream) screenStream.getTracks().forEach(t => t.stop());
                    screenPreview.srcObject = null;
                    screenStream = null;
                    stopScreenBtn.style.display = 'none';
                    startScreenBtn.style.display = 'inline-flex';
                } catch (e) {}
            }

            function startMotionCheck() {
                try {
                    stopMotionCheck();
                    const canvas = document.createElement('canvas');
                    canvas.width = 160; canvas.height = 120;
                    const ctx = canvas.getContext('2d');
                    motionInterval = setInterval(() => {
                        try {
                            if (!cameraPreview || cameraPreview.readyState < 2) return;
                            ctx.drawImage(cameraPreview, 0, 0, canvas.width, canvas.height);
                            const d = ctx.getImageData(0, 0, canvas.width, canvas.height);
                            if (!lastImageData) { lastImageData = d.data.slice(0); lowMotionCount = 0; return; }
                            let diff = 0;
                            for (let i = 0; i < d.data.length; i += 4) {
                                const v = Math.abs(d.data[i] - lastImageData[i]) + Math.abs(d.data[i+1] - lastImageData[i+1]) + Math.abs(d.data[i+2] - lastImageData[i+2]);
                                if (v > 20) diff++;
                            }
                            lastImageData = d.data.slice(0);
                            if (diff < MOTION_DIFF_THRESHOLD) {
                                lowMotionCount++;
                            } else {
                                lowMotionCount = 0;
                            }
                            if (lowMotionCount >= 3) {
                                showVideoWarning('We detect very little movement. Please ensure your face is visible and you are not using a static image or video.');
                            }
                        } catch (e) { /* ignore */ }
                    }, MOTION_CHECK_INTERVAL);
                } catch (e) { /* ignore */ }
            }

            function stopMotionCheck() {
                try { if (motionInterval) clearInterval(motionInterval); motionInterval = null; lastImageData = null; lowMotionCount = 0; } catch (e) {}
            }

            // --- Face expression tracking using face-api.js ---
            let faceDetectInterval = null;
            let faceOverlayCanvas = null;
            let faceOverlayCtx = null;
            let lastDominantExpression = null;
            let sameExpressionCount = 0;
            const SAME_EXPR_LIMIT = 20; // number of frames with same dominant expression before warning
            const FACE_DETECT_INTERVAL_MS = 300; // detection polling interval

            async function ensureFaceApiModels(modelBaseUrl) {
                if (!window.faceapi) return false;
                const base = modelBaseUrl || (window.FACE_API_MODEL_URL || 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights');
                try {
                    // load minimal required models
                    await faceapi.nets.tinyFaceDetector.loadFromUri(base);
                    await faceapi.nets.faceLandmark68Net.loadFromUri(base);
                    await faceapi.nets.faceExpressionNet.loadFromUri(base);
                    return true;
                } catch (e) {
                    console.warn('Could not load face-api models from', base, e);
                    return false;
                }
            }

            async function startFaceTracking() {
                try {
                    if (!cameraPreview) return;
                    if (!window.faceapi) {
                        console.warn('face-api.js not loaded');
                        showVideoWarning('Face expression checks are unavailable (face-api.js not loaded).');
                        return;
                    }

                    // create overlay canvas that matches video size
                    if (!faceOverlayCanvas) {
                        faceOverlayCanvas = document.createElement('canvas');
                        faceOverlayCanvas.style.width = cameraPreview.style.width || cameraPreview.width + 'px';
                        faceOverlayCanvas.style.height = cameraPreview.style.height || cameraPreview.height + 'px';
                        faceOverlayCanvas.width = cameraPreview.videoWidth || 640;
                        faceOverlayCanvas.height = cameraPreview.videoHeight || 480;
                        faceOverlayCanvas.className = 'face-overlay-canvas';
                        // place canvas on top of the video preview
                        const wrapper = cameraPreview.parentElement || cameraPreview;
                        wrapper.style.position = 'relative';
                        faceOverlayCanvas.style.position = 'absolute';
                        faceOverlayCanvas.style.left = cameraPreview.offsetLeft + 'px';
                        faceOverlayCanvas.style.top = cameraPreview.offsetTop + 'px';
                        faceOverlayCanvas.style.pointerEvents = 'none';
                        cameraPreview.insertAdjacentElement('afterend', faceOverlayCanvas);
                        faceOverlayCtx = faceOverlayCanvas.getContext('2d');
                    }

                    // attempt to load models (non-blocking)
                    const ok = await ensureFaceApiModels();
                    if (!ok) {
                        showVideoWarning('Face-expression models could not be loaded. Host models locally or set FACE_API_MODEL_URL.');
                    }

                    // stop any previous interval
                    if (faceDetectInterval) clearInterval(faceDetectInterval);
                    sameExpressionCount = 0;
                    lastDominantExpression = null;

                    faceDetectInterval = setInterval(async () => {
                        try {
                            if (!cameraPreview || cameraPreview.readyState < 2) return;
                            // ensure canvas size matches video
                            if (faceOverlayCanvas && (faceOverlayCanvas.width !== cameraPreview.videoWidth || faceOverlayCanvas.height !== cameraPreview.videoHeight)) {
                                faceOverlayCanvas.width = cameraPreview.videoWidth || 640;
                                faceOverlayCanvas.height = cameraPreview.videoHeight || 480;
                            }

                            // use tiny detector for speed
                            const detection = await faceapi.detectSingleFace(cameraPreview, new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceExpressions();
                            faceOverlayCtx && faceOverlayCtx.clearRect(0,0,faceOverlayCanvas.width, faceOverlayCanvas.height);
                            if (!detection) {
                                showVideoWarning('No face detected. Please ensure your face is visible to the camera.');
                                lastDominantExpression = null;
                                sameExpressionCount = 0;
                                return;
                            }

                            // clear any previous warning
                            try { const w = document.getElementById('videoIntegrityWarning'); if (w) w.textContent = ''; } catch (e) {}

                            // draw box & landmarks
                            const resized = faceapi.resizeResults(detection, { width: faceOverlayCanvas.width, height: faceOverlayCanvas.height });
                            faceapi.draw.drawDetections(faceOverlayCanvas, resized);
                            faceapi.draw.drawFaceLandmarks(faceOverlayCanvas, resized);

                            // expression analysis
                            const expr = detection.expressions || {};
                            let dominant = null; let maxp = 0;
                            for (const k of Object.keys(expr)) {
                                if (expr[k] > maxp) { maxp = expr[k]; dominant = k; }
                            }
                            // if same expression persists for many frames, warn (could indicate static image)
                            if (dominant) {
                                if (lastDominantExpression === dominant) {
                                    sameExpressionCount++;
                                } else {
                                    sameExpressionCount = 0;
                                    lastDominantExpression = dominant;
                                }
                                if (sameExpressionCount >= SAME_EXPR_LIMIT) {
                                    showVideoWarning('Expression unchanged for several seconds — please stay naturally expressive and avoid using static images.');
                                }
                            }
                        } catch (e) {
                            // don't spam console
                            // console.warn('face detect error', e);
                        }
                    }, FACE_DETECT_INTERVAL_MS);
                } catch (err) {
                    console.warn('startFaceTracking error', err);
                }
            }

            function stopFaceTracking() {
                try {
                    if (faceDetectInterval) clearInterval(faceDetectInterval);
                    faceDetectInterval = null;
                    lastDominantExpression = null;
                    sameExpressionCount = 0;
                    if (faceOverlayCtx && faceOverlayCanvas) {
                        faceOverlayCtx.clearRect(0,0,faceOverlayCanvas.width, faceOverlayCanvas.height);
                    }
                    if (faceOverlayCanvas && faceOverlayCanvas.parentElement) {
                        try { faceOverlayCanvas.remove(); } catch (e) {}
                        faceOverlayCanvas = null;
                        faceOverlayCtx = null;
                    }
                } catch (e) {}
            }

            function setVideoRecordingIndicator(visible) {
                if (!videoRecordingIndicator) return;
                videoRecordingIndicator.style.display = visible ? 'inline-flex' : 'none';
            }

            startCameraBtn && (startCameraBtn.onclick = startCamera);
            stopCameraBtn && (stopCameraBtn.onclick = stopCamera);
            startScreenBtn && (startScreenBtn.onclick = startScreenShare);
            stopScreenBtn && (stopScreenBtn.onclick = stopScreenShare);

            startVideoRecBtn && (startVideoRecBtn.onclick = async () => {
                try {
                    // create combined stream (video from camera + screen as separate tracks; audio from camera if available)
                    combinedStream = new MediaStream();
                    if (cameraStream) {
                        cameraStream.getVideoTracks().forEach(t => combinedStream.addTrack(t));
                        cameraStream.getAudioTracks().forEach(t => combinedStream.addTrack(t));
                    }
                    if (screenStream) {
                        screenStream.getVideoTracks().forEach(t => combinedStream.addTrack(t));
                        // some platforms provide audio on screenStream; include if present
                        screenStream.getAudioTracks().forEach(t => combinedStream.addTrack(t));
                    }

                    if (!cameraStream && !screenStream) {
                        // try to at least start camera automatically if user didn't
                        await startCamera();
                        if (cameraStream) cameraStream.getVideoTracks().forEach(t => combinedStream.addTrack(t));
                        if (cameraStream) cameraStream.getAudioTracks().forEach(t => combinedStream.addTrack(t));
                    }

                    if (!combinedStream || combinedStream.getTracks().length === 0) {
                        showVideoWarning('No media tracks available to record. Start camera or screen share first.');
                        return;
                    }

                    videoChunks = [];
                    try {
                        mediaRecorderVideo = new MediaRecorder(combinedStream, { mimeType: 'video/webm;codecs=vp9,opus' });
                    } catch (e) {
                        mediaRecorderVideo = new MediaRecorder(combinedStream);
                    }
                    mediaRecorderVideo.ondataavailable = (ev) => { if (ev.data && ev.data.size) videoChunks.push(ev.data); };
                    mediaRecorderVideo.onstop = () => {
                        try {
                            _lastVideoBlob = new Blob(videoChunks, { type: 'video/webm' });
                            _lastVideoUrl = URL.createObjectURL(_lastVideoBlob);
                            window._lastInterviewVideoBlob = _lastVideoBlob;
                            window._lastInterviewVideoUrl = _lastVideoUrl;
                            // show playback below controls
                            const wrap = document.createElement('div');
                            wrap.style.marginTop = '8px';
                            wrap.innerHTML = `<div>Recorded video:</div><video controls src="${_lastVideoUrl}" style="width:100%;max-height:360px"></video>`;
                            answerArea.appendChild(wrap);
                        } catch (err) { showVideoWarning('Recording saved, but could not create playback: ' + String(err)); }
                        setVideoRecordingIndicator(false);
                        // stop all tracks on streams
                        try { if (cameraStream) cameraStream.getTracks().forEach(t => t.stop()); } catch (e) {}
                        try { if (screenStream) screenStream.getTracks().forEach(t => t.stop()); } catch (e) {}
                    };

                    mediaRecorderVideo.start();
                    setVideoRecordingIndicator(true);
                    startVideoRecBtn.style.display = 'none';
                    stopVideoRecBtn.style.display = 'inline-flex';
                } catch (err) {
                    showVideoWarning('Could not start video recording: ' + (err && err.message ? err.message : String(err)));
                }
            });

            stopVideoRecBtn && (stopVideoRecBtn.onclick = () => {
                try {
                    if (mediaRecorderVideo && mediaRecorderVideo.state !== 'inactive') mediaRecorderVideo.stop();
                    if (combinedStream) combinedStream.getTracks().forEach(t => t.stop());
                } catch (e) {}
                setVideoRecordingIndicator(false);
                startVideoRecBtn.style.display = 'inline-flex';
                stopVideoRecBtn.style.display = 'none';
            });

            // expose finalize helper for video so Submit can await/stop and collect summary
            window._finalizeInterviewVideoForQuestion = function() {
                return new Promise((resolve) => {
                    try {
                        // stop recording if still active
                        if (mediaRecorderVideo && mediaRecorderVideo.state === 'recording') {
                            const onStopped = () => {
                                try { mediaRecorderVideo.removeEventListener && mediaRecorderVideo.removeEventListener('stop', onStopped); } catch (e) {}
                                const manual = (videoSummary && videoSummary.value) ? videoSummary.value.trim() : '';
                                resolve(manual);
                            };
                            try { mediaRecorderVideo.addEventListener && mediaRecorderVideo.addEventListener('stop', onStopped); } catch (e) {}
                            try { mediaRecorderVideo.stop(); } catch (e) {}
                            // fallback: resolve after a short timeout
                            setTimeout(() => { const manual = (videoSummary && videoSummary.value) ? videoSummary.value.trim() : ''; resolve(manual); }, 1500);
                            return;
                        }

                        // if recorded blob exists, return manual summary (the media blob is attached separately)
                        if (_lastVideoBlob || window._lastInterviewVideoBlob) {
                            window._lastInterviewVideoBlob = _lastVideoBlob || window._lastInterviewVideoBlob || null;
                            window._lastInterviewVideoUrl = _lastVideoUrl || window._lastInterviewVideoUrl || null;
                            const manual = (videoSummary && videoSummary.value) ? videoSummary.value.trim() : '';
                            resolve(manual);
                            return;
                        }

                        // nothing recorded — just return manual text if any
                        const manual = (videoSummary && videoSummary.value) ? videoSummary.value.trim() : '';
                        resolve(manual);
                    } catch (e) { resolve(''); }
                });
            };
        }

        // update prev button
        prevBtn.style.display = current > 0 ? 'inline-flex' : 'none';
    }

    prevBtn.addEventListener('click', () => {
        if (current > 0) {
            current--;
            renderQuestion();
        }
    });

    submitBtn.addEventListener('click', async () => {
        const q = questions[current];
        let answerText = '';
        if (mode === 'audio') {
            // finalize any running recognition and get the full transcript
            try {
                if (window._finalizeInterviewAudioForQuestion) {
                    answerText = (await window._finalizeInterviewAudioForQuestion()) || '';
                } else {
                    const t = document.getElementById('transcript');
                    answerText = t ? t.textContent.trim() : '';
                }
            } catch (e) {
                const t = document.getElementById('transcript');
                answerText = t ? t.textContent.trim() : '';
            }
        } else if (mode === 'video') {
            try {
                if (window._finalizeInterviewVideoForQuestion) {
                    answerText = (await window._finalizeInterviewVideoForQuestion()) || '';
                } else {
                    const ta = document.getElementById('videoSummary');
                    answerText = ta ? ta.value.trim() : '';
                }
            } catch (e) {
                const ta = document.getElementById('videoSummary');
                answerText = ta ? ta.value.trim() : '';
            }
        } else {
            const ta = document.getElementById('textAnswer');
            answerText = ta ? ta.value.trim() : '';
        }

        if (!answerText) {
            if (!confirm('You have not provided an answer. Do you want to skip?')) return;
        }

    const scored = scoreAnswer(answerText, q);
    // attach media playback URL if recorded during this question
    const audioUrl = (window && window._lastInterviewAudioUrl) ? window._lastInterviewAudioUrl : null;
    const videoUrl = (window && window._lastInterviewVideoUrl) ? window._lastInterviewVideoUrl : null;
    results.push(Object.assign({ question: q.text, answer: answerText, audioUrl: audioUrl, videoUrl: videoUrl }, scored));

        // show immediate feedback
        const feedbackArea = document.getElementById('aiFeedbackArea');
        if (feedbackArea) feedbackArea.innerHTML = `<div class="help-text">Score: ${scored.score}% — ${scored.feedback}</div>`;

        // move next or finish
        current++;
        if (current < questions.length) {
            setTimeout(renderQuestion, 800);
        } else {
            // finished
            showInterviewResults(results, mode, questions);
        }
    });

    renderQuestion();
}

function closeInterviewSession() {
    const modal = document.getElementById('interviewSessionModal');
    if (modal) modal.remove();
}

function showInterviewResults(results, mode = 'text', questions = []) {
    closeInterviewSession();
    const avg = Math.round(results.reduce((s, r) => s + r.score, 0) / results.length);
    // persist session for analytics
    try {
        const skillsCovered = Array.from(new Set((questions || []).flatMap(q => (q.keywords || []).map(k => String(k).toLowerCase()))));
        const session = { ts: Date.now(), mode: mode || 'text', avg, results, skillsCovered };
        interviewHistory.unshift(session);
        // keep last 100
        if (interviewHistory.length > 100) interviewHistory.length = 100;
        saveInterviewHistory();
    } catch (e) { console.warn('Could not persist interview session', e); }

    const details = results.map(r => {
        const audioHtml = r.audioUrl ? `<div style="margin-top:8px">Recorded audio:<br><audio controls src="${r.audioUrl}"></audio></div>` : '';
        const videoHtml = r.videoUrl ? `<div style="margin-top:8px">Recorded video:<br><video controls src="${r.videoUrl}" style="max-width:100%;height:auto"></video></div>` : '';
        return `
        <div class="stat-card" style="margin-bottom:8px;padding:8px">
            <strong>Q:</strong> ${r.question}<br>
            <strong>Your answer:</strong> ${r.answer || '<em>No answer</em>'}<br>
            <strong>Score:</strong> ${r.score}% — ${r.feedback}
            ${audioHtml}
            ${videoHtml}
        </div>
    `}).join('');

    const modalHTML = `
        <div id="interviewResultsModal" class="modal-overlay">
            <div class="modal-content">
                <div class="modal-header">
                    <h2>Interview Results</h2>
                    <button class="modal-close" onclick="closeInterviewResults()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="stat-card">
                        <h3>Overall Score: ${avg}%</h3>
                        <p>${avg >= 80 ? 'Excellent performance' : avg >=60 ? 'Good, can improve' : 'Needs improvement'}</p>
                    </div>
                    <div>${details}</div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-outline" onclick="closeInterviewResults()">Close</button>
                    <button class="btn btn-primary" onclick="renderAnalytics();navigateTo('analytics')">View Analytics</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function closeInterviewResults() {
    const modal = document.getElementById('interviewResultsModal');
    if (modal) modal.remove();
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    generateStars();
    filterAndSortJobs();
    renderHRPage();
    updateSavedJobsCount();
    showStep(1);
    // restore persisted data
    restoreStateOnLoad();
    // render training catalog and dashboard
    renderTrainingPage();
    // ensure dashboard selector exists and render dashboard
    try {
        const sel = document.getElementById('dashboardRoleSelect');
        if (sel) sel.value = sel.value || 'student';
    } catch (e) {}
    renderTrainingDashboard();
});

// --- Profile tutorial modal (Watch Tutorial) ---
function openProfileTutorial(startIndex = 0) {
    // Replace these with your real tutorial video IDs or local sources
    const tutorialVideos = [
        { provider: 'youtube', id: 'dQw4w9WgXcQ', title: 'How to build a strong profile' },
        { provider: 'youtube', id: '3JZ_D3ELwOQ', title: 'Adding proofs & projects' }
    ];

    let current = Math.max(0, Math.min(startIndex, tutorialVideos.length - 1));

    const modalHTML = `
        <div id="profileTutorialModal" class="modal-overlay">
            <div class="modal-content" style="max-width:1000px;">
                <div class="modal-header">
                    <h2 id="tutorialTitle"></h2>
                    <button class="modal-close" onclick="closeProfileTutorial()">&times;</button>
                </div>
                <div class="modal-body" style="padding:0;">
                    <div id="tutorialPlayer" style="width:100%;height:70vh;display:flex;align-items:center;justify-content:center;">
                        <!-- player injected here -->
                    </div>
                </div>
                <div class="modal-footer" style="display:flex;justify-content:space-between;align-items:center;gap:1rem;">
                    <div>
                        <button class="btn btn-outline" id="tutorialPrev">Prev</button>
                        <button class="btn btn-outline" id="tutorialNext">Next</button>
                    </div>
                    <div>
                        <button class="btn btn-primary" onclick="closeProfileTutorial()">Close</button>
                    </div>
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    const playerContainer = document.getElementById('tutorialPlayer');
    const titleEl = document.getElementById('tutorialTitle');
    const btnPrev = document.getElementById('tutorialPrev');
    const btnNext = document.getElementById('tutorialNext');
    const modalEl = document.getElementById('profileTutorialModal');

    function renderCurrent() {
        const item = tutorialVideos[current];
        titleEl.textContent = `${item.title} (${current + 1} / ${tutorialVideos.length})`;
        // clear
        playerContainer.innerHTML = '';
        if (item.provider === 'youtube') {
            const iframe = document.createElement('iframe');
            iframe.width = '100%';
            iframe.height = '100%';
            iframe.src = `https://www.youtube.com/embed/${item.id}`;
            iframe.frameBorder = '0';
            iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
            iframe.allowFullscreen = true;
            playerContainer.appendChild(iframe);
        } else if (item.provider === 'local') {
            const video = document.createElement('video');
            video.width = '100%';
            video.height = '100%';
            video.controls = true;
            const src = document.createElement('source');
            src.src = item.src;
            src.type = item.type || 'video/mp4';
            video.appendChild(src);
            playerContainer.appendChild(video);
        }

        btnPrev.disabled = current === 0;
        btnNext.disabled = current === (tutorialVideos.length - 1);
    }

    btnPrev.addEventListener('click', () => {
        if (current > 0) {
            current -= 1;
            renderCurrent();
        }
    });
    btnNext.addEventListener('click', () => {
        if (current < tutorialVideos.length - 1) {
            current += 1;
            renderCurrent();
        }
    });

    // close on overlay click
    modalEl.addEventListener('click', (e) => {
        if (e.target === modalEl) closeProfileTutorial();
    });

    // Esc to close
    function onKey(e) { if (e.key === 'Escape') closeProfileTutorial(); }
    document.addEventListener('keydown', onKey);
    modalEl._cleanup = () => { document.removeEventListener('keydown', onKey); };

    renderCurrent();
}

function closeProfileTutorial() {
    const modal = document.getElementById('profileTutorialModal');
    if (modal) {
        try { if (typeof modal._cleanup === 'function') modal._cleanup(); } catch (e) {}
        modal.remove();
    }
}

// ---------------- Search & Filters ----------------
function filterAndSortJobs() {
    // Start from full jobs list, apply active filters
    filteredAndSortedJobs = jobs.filter(job => {
        // location filter (partial match)
        if (activeFilters.location && !job.location.toLowerCase().includes(activeFilters.location.toLowerCase())) return false;
        // type filter (exact match unless empty)
        if (activeFilters.type && activeFilters.type !== 'Any' && job.type !== activeFilters.type) return false;
        // minimum match score
        if (activeFilters.minMatch && job.matchScore < activeFilters.minMatch) return false;
        // skills (all required skills must be present)
        if (activeFilters.skills && activeFilters.skills.length) {
            const jobSkills = job.skills.map(s => s.toLowerCase());
            for (const sk of activeFilters.skills) {
                if (!jobSkills.includes(sk.toLowerCase())) return false;
            }
        }
        // If user selected a degree, hide jobs that explicitly list acceptedDegrees and do not include this degree
        if (userDegree) {
            try {
                if (Array.isArray(job.acceptedDegrees) && job.acceptedDegrees.length && !job.acceptedDegrees.map(d => String(d).toLowerCase()).includes(userDegree)) {
                    return false;
                }
            } catch (e) {}
        }
        return true;
    });

    const q = (currentSearchQuery || '').trim().toLowerCase();
    if (q) {
        // score jobs by query relevance and then by matchScore
        const terms = q.split(/\s+/).filter(Boolean);
        const scored = filteredAndSortedJobs.map(job => {
            let score = 0;
            const hay = `${job.title} ${job.company} ${job.description} ${job.skills.join(' ')}`.toLowerCase();
            // exact contain gives big boost
            if (hay.includes(q)) score += 100;
            // strong boost if company name includes the query
            const company = (job.company || '').toLowerCase();
            if (company.includes(q)) score += 200;
            // term matches
            for (const t of terms) {
                if (hay.includes(t)) score += 10;
                if (job.skills.some(s => s.toLowerCase().includes(t))) score += 20;
            }
            // degree boost: if user has selected a degree and job content matches degree keywords, boost it
            try {
                if (userDegree && jobMatchesDegree(job, userDegree)) score += 150;
            } catch (e) {}
            // also consider matchScore as tie-breaker
            score += job.matchScore / 100;
            return { job, score };
        });
        scored.sort((a, b) => b.score - a.score);
        filteredAndSortedJobs = scored.map(s => s.job);
    } else {
        // no search query: sort by whether it matches selected degree first, then by matchScore desc
        if (userDegree) {
            filteredAndSortedJobs.sort((a, b) => {
                const aMatch = jobMatchesDegree(a, userDegree) ? 1 : 0;
                const bMatch = jobMatchesDegree(b, userDegree) ? 1 : 0;
                if (aMatch !== bMatch) return bMatch - aMatch; // matched degree jobs first
                return b.matchScore - a.matchScore;
            });
        } else {
            filteredAndSortedJobs.sort((a, b) => b.matchScore - a.matchScore);
        }
    }

    // ensure jobsToShow is not larger than available
    jobsToShow = Math.min(jobsToShow, filteredAndSortedJobs.length || 0);
    renderJobs();
}

function performSearch() {
    const input = document.getElementById('jobSearchInput');
    currentSearchQuery = input ? input.value : '';
    filterAndSortJobs();
}

// Debounced wrapper so typing doesn't re-run search on every keystroke
let _searchDebounceTimer = null;
function performSearchDebounced(delay = 250) {
    if (_searchDebounceTimer) clearTimeout(_searchDebounceTimer);
    _searchDebounceTimer = setTimeout(() => {
        performSearch();
        _searchDebounceTimer = null;
    }, delay);
}

function openFiltersModal() {
    // build modal HTML
    const modalHTML = `
        <div id="filtersModal" class="modal-overlay">
            <div class="modal-content" style="max-width:600px;">
                <div class="modal-header">
                    <h2>Filter Jobs</h2>
                    <button class="modal-close" onclick="closeFiltersModal()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>Location (city or state)</label>
                        <input id="filterLocationInput" type="text" value="${activeFilters.location || ''}" placeholder="e.g., Mumbai, Maharashtra">
                    </div>
                    <div class="form-group">
                        <label>Job Type</label>
                        <select id="filterTypeSelect">
                            <option>Any</option>
                            <option>Full-time</option>
                            <option>Part-time</option>
                            <option>Internship</option>
                            <option>Contract</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Minimum Match Score (%)</label>
                        <input id="filterMinMatch" type="number" min="0" max="100" value="${activeFilters.minMatch || 0}">
                    </div>
                    <div class="form-group">
                        <label>Required Skills (comma separated)</label>
                        <input id="filterSkillsInput" type="text" placeholder="e.g., React, Node.js" value="${(activeFilters.skills || []).join(', ')}">
                    </div>
                </div>
                <div class="modal-footer">
                    <div style="display:flex;gap:8px;align-items:center">
                        <button class="btn btn-outline" onclick="clearFilters()">Clear</button>
                        <button class="btn btn-primary" id="applyFiltersBtn">Apply Filters</button>
                    </div>
                    <div>
                        <button class="btn btn-outline" onclick="closeFiltersModal()">Close</button>
                    </div>
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    // set selected type if present
    const sel = document.getElementById('filterTypeSelect');
    if (sel && activeFilters.type) sel.value = activeFilters.type;

    document.getElementById('applyFiltersBtn').addEventListener('click', applyFilters);

    // close on overlay click
    const modalEl = document.getElementById('filtersModal');
    modalEl.addEventListener('click', (e) => { if (e.target === modalEl) closeFiltersModal(); });
}

function closeFiltersModal() {
    const modal = document.getElementById('filtersModal');
    if (modal) modal.remove();
}

function applyFilters() {
    const loc = document.getElementById('filterLocationInput');
    const type = document.getElementById('filterTypeSelect');
    const minMatch = document.getElementById('filterMinMatch');
    const skills = document.getElementById('filterSkillsInput');

    activeFilters.location = loc ? (loc.value || '').trim() : '';
    activeFilters.type = type ? (type.value || 'Any') : 'Any';
    activeFilters.minMatch = minMatch && minMatch.value ? parseInt(minMatch.value, 10) : 0;
    activeFilters.skills = skills && skills.value ? skills.value.split(',').map(s => s.trim()).filter(Boolean) : [];

    closeFiltersModal();
    filterAndSortJobs();
}

function clearFilters() {
    activeFilters = { location: '', type: 'Any', minMatch: 0, skills: [] };
    // clear inputs if modal is open
    const loc = document.getElementById('filterLocationInput'); if (loc) loc.value = '';
    const type = document.getElementById('filterTypeSelect'); if (type) type.value = 'Any';
    const minMatch = document.getElementById('filterMinMatch'); if (minMatch) minMatch.value = 0;
    const skills = document.getElementById('filterSkillsInput'); if (skills) skills.value = '';

    filterAndSortJobs();
}

// Prompt the user to input the name printed on their Aadhaar card (simple text prompt)
// Replace the old window.prompt-based Aadhaar name collection with a nicer modal.
function promptAadhaarName(proof) {
    return new Promise((resolve, reject) => {
        try {
            // build modal
            const modalId = 'aadhaarNameModal';
            // remove existing if any
            const existing = document.getElementById(modalId);
            if (existing) existing.remove();

            const modalHTML = `
                <div id="${modalId}" class="modal-overlay">
                    <div class="modal-content" style="max-width:520px;">
                        <div class="modal-header">
                            <h2>Enter name from Aadhaar</h2>
                            <button class="modal-close" id="${modalId}_close">&times;</button>
                        </div>
                        <div class="modal-body">
                            <p style="color:#9ca3af">Please type the name exactly as shown on your Aadhaar card. This helps us verify your identity and reduce spam.</p>
                            <div class="form-group">
                                <label>Name on Aadhaar</label>
                                <input id="aadhaarNameInput" type="text" placeholder="First Last" style="width:100%;padding:8px;border-radius:6px;background:rgba(31,41,55,0.4);border:1px solid rgba(148,163,184,0.06);color:#fff">
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button class="btn btn-outline" id="${modalId}_cancel">Cancel</button>
                            <button class="btn btn-primary" id="${modalId}_save">Save</button>
                        </div>
                    </div>
                </div>
            `;

            document.body.insertAdjacentHTML('beforeend', modalHTML);
            const modal = document.getElementById(modalId);
            const input = document.getElementById('aadhaarNameInput');
            const btnSave = document.getElementById(`${modalId}_save`);
            const btnCancel = document.getElementById(`${modalId}_cancel`);
            const btnClose = document.getElementById(`${modalId}_close`);

            function cleanup() {
                try { modal.remove(); } catch (e) {}
            }

            btnSave.addEventListener('click', () => {
                const val = (input.value || '').trim();
                if (!val) {
                    input.style.borderColor = '#ef4444';
                    return;
                }
                cleanup();
                resolve(val);
            });

            function cancel() { cleanup(); reject(new Error('User cancelled')); }
            btnCancel.addEventListener('click', cancel);
            btnClose.addEventListener('click', cancel);

            // close on overlay click
            modal.addEventListener('click', (e) => { if (e.target === modal) cancel(); });

            // focus
            setTimeout(() => { input.focus(); }, 50);
        } catch (err) {
            reject(err);
        }
    });
}

// Compare profile name tokens with aadhaarName. Returns true if they likely refer to same person.
function namesMatch(first, last, aadhaarName) {
    const profileFull = ((first || '') + ' ' + (last || '')).trim().toLowerCase();
    const aad = (aadhaarName || '').trim().toLowerCase();
    if (!profileFull || !aad) return false;
    // normalize: remove punctuation
    const normalize = s => s.replace(/[\.,'"\-]/g, ' ').replace(/\s+/g, ' ').trim();
    const p = normalize(profileFull);
    const a = normalize(aad);
    if (p === a) return true;
    // token overlap: require at least first name and one other token overlap or strong prefix match
    const pTokens = p.split(' ').filter(Boolean);
    const aTokens = a.split(' ').filter(Boolean);
    // if profile has only first name, check first token equality
    if (pTokens.length === 1 && aTokens[0] === pTokens[0]) return true;
    // require at least two tokens and overlap of first name and last name or initials
    const firstMatch = pTokens[0] && aTokens.some(t => t.startsWith(pTokens[0]));
    const lastMatch = pTokens.length > 1 && aTokens.some(t => t.startsWith(pTokens[pTokens.length - 1]));
    if (firstMatch && (lastMatch || aTokens.length > 1)) return true;
    // allow cases where Aadhaar contains full name but profile uses initials
    if (pTokens.length > 1 && a.includes(pTokens[0]) && a.includes(pTokens[pTokens.length - 1])) return true;
    return false;
}

// Validate Aadhaar match before proceeding from Step 3: if an Aadhaar proof exists, it must match
function validateAadhaarMatch() {
    // find Aadhaar proofs
    const aadProofs = uploadedProofs.filter(p => p.type && p.type.toLowerCase() === 'aadhaar');
    if (!aadProofs.length) return true; // no Aadhaar provided, allow proceeding

    // take the first Aadhaar proof for validation
    const proof = aadProofs[0];
    const aadhaarName = (proof.aadhaarName || '').trim();
    const first = (document.getElementById('firstNameInput') || {}).value || '';
    const last = (document.getElementById('lastNameInput') || {}).value || '';

    if (!aadhaarName) {
        alert('Please provide the name printed on your Aadhaar for the uploaded Aadhaar file.');
        // prompt now
        try { promptAadhaarName(proof).then(name => { proof.aadhaarName = name; renderUploadedProofs(); }).catch(() => {}); } catch (e) {}
        return false;
    }

    if (!namesMatch(first, last, aadhaarName)) {
        alert('Aadhaar name does not match the profile name. Please correct your profile or upload a matching Aadhaar.');
        return false;
    }

    return true;
}

// ---------------- HR chat persistence ----------------
function saveHRHistory() {
    try {
        localStorage.setItem(STORAGE_KEYS.HR_CHAT, JSON.stringify(hrChatHistory));
    } catch (e) {
        console.warn('Could not save HR chat history', e);
    }
}

function loadHRHistory() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.HR_CHAT);
        if (!raw) return;
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') hrChatHistory = obj;
    } catch (e) {
        console.warn('Could not load HR chat history', e);
    }
}

// Toggle a milestone checkbox for a roadmap course step.
function toggleMilestone(courseId, idx) {
    try {
        if (!trainingState.assessments || !trainingState.assessments.lastAssessment) return;
        const m = trainingState.assessments.lastAssessment.milestonesCompleted || {};
        if (!m[courseId]) return;
        m[courseId][idx] = !m[courseId][idx];
        trainingState.assessments.lastAssessment.milestonesCompleted = m;

        // Persist change
        saveTrainingState();

        // Update DOM checkbox if present
        const el = document.getElementById(`ms_${courseId}_${idx}`);
        if (el) el.checked = m[courseId][idx];

        // If all milestones complete and the user is enrolled, mark course complete and generate certificate/offer
        const allDone = m[courseId].every(Boolean);
        if (allDone && trainingState.enrollments && trainingState.enrollments[courseId] && !trainingState.enrollments[courseId].completed) {
            const e = trainingState.enrollments[courseId];
            e.progress = 100;
            e.completed = true;
            const course = courses.find(c => c.id === courseId) || { title: 'Course' };
            const name = ((document.getElementById('firstNameInput')||{}).value || '') + ' ' + ((document.getElementById('lastNameInput')||{}).value || '');
            e.certificateDataUrl = generateCertificateDataUrl(course.title, name || 'Learner');
            const partner = (course.partnerCompanies && course.partnerCompanies[0]) || 'Partner Company';
            const start = new Date(); start.setDate(start.getDate() + 14);
            e.internshipOffer = { company: partner, role: course.internshipRole || (course.title + ' Intern'), startDate: start.toISOString().slice(0,10), status: 'offered' };
            alert(`All milestones complete for ${course.title}. Course marked complete. Certificate issued and internship offer generated with ${partner}.`);
            saveTrainingState();
            renderTrainingDashboard();
        }
    } catch (err) {
        console.warn('toggleMilestone error', err);
    }
}

// Prompt user to enter the name printed on a generic document (certificate or marks card)
function promptDocumentName(proof) {
    return new Promise((resolve, reject) => {
        try {
            const modalId = 'docNameModal';
            const existing = document.getElementById(modalId);
            if (existing) existing.remove();
            const modalHTML = `
                <div id="${modalId}" class="modal-overlay">
                    <div class="modal-content" style="max-width:520px;">
                        <div class="modal-header">
                            <h2>Enter name printed on the document</h2>
                            <button class="modal-close" id="${modalId}_close">&times;</button>
                        </div>
                        <div class="modal-body">
                            <p style="color:#9ca3af">Please type the name exactly as shown on the certificate / marks card.</p>
                            <div class="form-group">
                                <label>Document Name</label>
                                <input id="docNameInput" type="text" placeholder="Full name on document" style="width:100%;padding:8px;border-radius:6px;background:rgba(31,41,55,0.4);border:1px solid rgba(148,163,184,0.06);color:#fff">
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button class="btn btn-outline" id="${modalId}_cancel">Cancel</button>
                            <button class="btn btn-primary" id="${modalId}_save">Save</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', modalHTML);
            const modal = document.getElementById(modalId);
            const input = document.getElementById('docNameInput');
            const btnSave = document.getElementById(`${modalId}_save`);
            const btnCancel = document.getElementById(`${modalId}_cancel`);
            const btnClose = document.getElementById(`${modalId}_close`);

            function cleanup() { try { modal.remove(); } catch (e) {} }

            btnSave.addEventListener('click', () => {
                const val = (input.value || '').trim();
                if (!val) { input.style.borderColor = '#ef4444'; return; }
                cleanup(); resolve(val);
            });
            function cancel() { cleanup(); reject(new Error('User cancelled')); }
            btnCancel.addEventListener('click', cancel);
            btnClose.addEventListener('click', cancel);
            modal.addEventListener('click', (e) => { if (e.target === modal) cancel(); });
            setTimeout(() => { input.focus(); }, 50);
        } catch (err) { reject(err); }
    });
}

// Validate certificate and marks-card proofs: ensure document name matches profile name or Aadhaar name
function validateDocumentProofs() {
    // find certificate/marks proofs
    const docProofs = uploadedProofs.filter(p => p.type && (p.type.toLowerCase().includes('cert') || p.type.toLowerCase().includes('marks')));
    const first = (document.getElementById('firstNameInput') || {}).value || '';
    const last = (document.getElementById('lastNameInput') || {}).value || '';
    const normalize = s => (s || '').replace(/[\.,'"\-]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

    for (const proof of docProofs) {
        const docName = (proof.docName || '').trim();
        if (!docName) {
            alert(`Please provide the name printed on your ${proof.type} (${proof.name || 'uploaded file'}) to proceed.`);
            // prompt now
            try { promptDocumentName(proof).then(name => { proof.docName = name; renderUploadedProofs(); saveUploadedProofs(); }).catch(() => {}); } catch (e) {}
            return false;
        }

        // check match against profile
        if (namesMatch(first, last, docName)) continue; // ok

        // check against any Aadhaar proof name
        const aad = uploadedProofs.find(p => p.type && p.type.toLowerCase() === 'aadhaar' && p.aadhaarName);
        if (aad) {
            const a = normalize(aad.aadhaarName || '');
            const d = normalize(docName);
            if (a && (a === d || a.includes(d) || d.includes(a))) continue; // ok
        }

        // otherwise invalid
        alert(`The name on your uploaded ${proof.type} (${docName}) does not match your profile or Aadhaar name. Please re-upload a document that matches your official name before proceeding.`);
        proof.suspicious = true;
        proof.suspiciousReason = 'Document name mismatch';
        renderUploadedProofs();
        saveUploadedProofs();
        return false;
    }
    return true;
}

// Remove a proof by index (revokes object URL if present), persist and re-render
function removeProof(index) {
    try {
        if (typeof index !== 'number' || index < 0 || index >= uploadedProofs.length) return;
        const p = uploadedProofs[index];
        try { if (p && p.url) URL.revokeObjectURL(p.url); } catch (e) {}
        uploadedProofs.splice(index, 1);
        saveUploadedProofs();
        renderUploadedProofs();
    } catch (err) {
        console.warn('removeProof error', err);
    }
}

function removeProofByRef(proof) {
    const i = uploadedProofs.indexOf(proof);
    if (i >= 0) removeProof(i);
}

// Verify a single proof against current profile name and any uploaded Aadhaar name.
// Marks proof.suspicious and sets suspiciousReason when mismatch detected.
function verifyProofAgainstProfile(proof) {
    try {
        if (!proof || !proof.type) return;
        const first = (document.getElementById('firstNameInput') || {}).value || '';
        const last = (document.getElementById('lastNameInput') || {}).value || '';
        const normalize = s => (s || '').replace(/[\.,'"\-]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

        const lowType = (proof.type || '').toLowerCase();
        // Aadhaar: check aadhaarName presence and match to profile
        if (lowType === 'aadhaar') {
            if (proof.aadhaarName) {
                if (!namesMatch(first, last, proof.aadhaarName)) {
                    proof.suspicious = true;
                    proof.suspiciousReason = 'Aadhaar name does not match profile name';
                } else {
                    proof.suspicious = false;
                    proof.suspiciousReason = '';
                }
            }
            return;
        }

        // Certificates/Marks: require docName and match against profile or Aadhaar
        if (lowType.includes('cert') || lowType.includes('marks') || lowType.includes('certificate')) {
            const docName = (proof.docName || '').trim();
            if (!docName) {
                // leave as-is; higher-level flow will prompt for name
                return;
            }
            // match against profile
            if (namesMatch(first, last, docName)) {
                proof.suspicious = false;
                proof.suspiciousReason = '';
                return;
            }
            // match against any Aadhaar name
            const aad = uploadedProofs.find(p => p.type && p.type.toLowerCase() === 'aadhaar' && p.aadhaarName);
            if (aad && aad.aadhaarName) {
                const a = normalize(aad.aadhaarName || '');
                const d = normalize(docName);
                if (a && (a === d || a.includes(d) || d.includes(a))) {
                    proof.suspicious = false;
                    proof.suspiciousReason = '';
                    return;
                }
            }
            // otherwise mark suspicious
            proof.suspicious = true;
            proof.suspiciousReason = 'Document name does not match profile or Aadhaar name';
        }
    } catch (err) {
        console.warn('verifyProofAgainstProfile error', err);
    }
}