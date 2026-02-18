<?php
require_once 'config.php';
require_once 'auth.php';

// Start session
startSession();

// Check if user is logged in and redirect to login if not
if (!isLoggedIn()) {
    header('Location: login.php');
    exit();
}

$currentUser = getCurrentUser();
$userId = $currentUser['id'];
$userName = htmlspecialchars($currentUser['first_name'] . ' ' . $currentUser['last_name']);
$userEmail = htmlspecialchars($currentUser['email']);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>End JoblessNess!! - AI-Powered Job & Career Fulfillment Platform</title>
    <link rel="stylesheet" href="style.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

    <!-- User data for JavaScript -->
    <div id="userData" style="display:none;"
         data-user-id="<?php echo htmlspecialchars($userId); ?>"
         data-user-name="<?php echo htmlspecialchars($userName); ?>"
         data-user-email="<?php echo htmlspecialchars($userEmail); ?>">
    </div>

    <script>
        // Make user data available to JavaScript
        const userData = document.getElementById('userData');
        window.currentUser = {
            id: parseInt(userData.dataset.userId),
            name: userData.dataset.userName,
            email: userData.dataset.userEmail
        };
    </script>
</head>
<body>
    <!-- Navigation -->
    <nav class="navbar" id="navbar">
        <div class="nav-container">
            <div class="nav-logo" onclick="navigateTo('home')">
                <i class="fas fa-rocket"></i>
                <span>End JoblessNess!!</span>
            </div>
            
            <div class="nav-links" id="navLinks">
                <button class="nav-link active" data-page="home" onclick="navigateTo('home')">
                    <i class="fas fa-rocket"></i>
                    <span>Home</span>
                </button>
                <button class="nav-link" data-page="jobs" onclick="navigateTo('jobs')">
                    <i class="fas fa-briefcase"></i>
                    <span>Find Jobs</span>
                </button>
                <button class="nav-link" data-page="profile" onclick="navigateTo('profile')">
                    <i class="fas fa-user"></i>
                    <span>My Profile</span>
                </button>
                <button class="nav-link" data-page="interview" onclick="navigateTo('interview')">
                    <i class="fas fa-comment"></i>
                    <span>Mock Interview</span>
                </button>
                <button class="nav-link" data-page="training" onclick="navigateTo('training')">
                    <i class="fas fa-chalkboard-teacher"></i>
                    <span>Training</span>
                </button>
                <button class="nav-link" data-page="success" onclick="navigateTo('success')">
                    <i class="fas fa-user-tie"></i>
                    <span>Contact</span>
                </button>
                <button class="nav-link" onclick="logoutUser()" title="Logout">
                    <i class="fas fa-sign-out-alt"></i>
                    <span>Logout</span>
                </button>
            </div>

            <button class="mobile-toggle" onclick="toggleMobileMenu()">
                <i class="fas fa-bars" id="menuIcon"></i>
            </button>
        </div>
    </nav>

    <!-- Home Page -->
    <section class="page active" id="home">
        <div class="hero-section">
            <div class="cosmic-bg"></div>
            <div class="stars" id="stars"></div>
            
            <div class="hero-content">
                <div class="badge">
                    <i class="fas fa-sparkles"></i>
                    <span>Your Dream Career Awaits</span>
                </div>
                
                <h1 class="hero-title">
                    Transform Your <span class="gradient-text-purple">Skills</span> into Your <span class="gradient-text-yellow">Dream Job</span>
                </h1>
                
                <p class="hero-subtitle">
                    India's AI-powered platform that matches graduated students with their perfect job based on real skills, verified proofs, and genuine potential — not just resumes.
                </p>
                
                <div class="hero-buttons">
                    <button class="btn btn-primary" onclick="navigateTo('profile')">
                        Start Your Journey
                        <i class="fas fa-arrow-right"></i>
                    </button>
                    <button class="btn btn-outline" onclick="navigateTo('success')">
                        Contact Now
                    </button>
                </div>
                
                <div class="stats-grid">
                    <div class="stat-card">
                        <i class="fas fa-bullseye"></i>
                        <div class="stat-number">54,298+</div>
                        <div class="stat-label">Job Vacancies</div>
                    </div>
                    <div class="stat-card">
                        <i class="fas fa-award"></i>
                        <div class="stat-number">98%</div>
                        <div class="stat-label">Match Accuracy</div>
                    </div>
                    <div class="stat-card">
                        <i class="fas fa-chart-line"></i>
                        <div class="stat-number">25,000+</div>
                        <div class="stat-label">Success Stories</div>
                    </div>
                </div>
                
                <div class="motivational-quote">
                    <p>"Your skills are your superpower. Let us help you unlock opportunities that match your true potential, not just your degree."</p>
                </div>
            </div>
        </div>
    </section>

    <!-- Training Page -->
    <section class="page" id="training">
        <div class="page-container">
            <div class="page-header">
                <div class="badge">
                    <i class="fas fa-chalkboard"></i>
                    <span>Skill Training & Internship Pathways</span>
                </div>
                <h1>Industry-Aligned Training Programs</h1>
                <p>Short-term, mentor-led courses with hands-on projects, certificates, and guaranteed internships on successful completion.</p>
            </div>

            <!-- Quick Assessment -->
            <div class="form-card" style="margin-bottom:1.5rem;">
                <h2>AI Skill Assessment & Career Mapping</h2>
                <p class="help-text">Tell us your career goal and we'll suggest a personalized training roadmap to bridge your skill gaps.</p>
                <div style="display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap;">
                    <textarea id="careerGoalInput" placeholder="E.g., Become a Frontend Engineer at a product company" style="flex:1;min-height:80px;padding:8px;border-radius:6px;background:rgba(31,41,55,0.4);border:1px solid rgba(148,163,184,0.06);color:#fff"></textarea>
                    <div style="display:flex;flex-direction:column;gap:8px;min-width:180px">
                        <button class="btn btn-primary" onclick="runSkillAssessment()">Run Assessment</button>
                        <button class="btn btn-outline" onclick="renderTrainingPage()">Browse Courses</button>
                    </div>
                </div>
                <div id="assessmentResult" style="margin-top:12px;color:#d1d5db"></div>
            </div>

            <!-- Course Catalog -->
            <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px;">
                <input id="courseSearchInput" type="text" placeholder="Search courses or skills..." style="flex:1;padding:8px;border-radius:6px;background:rgba(31,41,55,0.4);border:1px solid rgba(148,163,184,0.08);color:#fff" oninput="renderTrainingPage()">
                <button class="btn btn-outline" onclick="renderTrainingPage()">Search</button>
            </div>

            <div id="courseCatalog" class="job-listings"></div>

            <!-- Modal containers -->
            <div id="courseModalContainer"></div>
        </div>
    </section>

    <!-- Training Dashboard (Students / Trainers / Recruiters) -->
    <section class="page" id="trainingDashboard">
        <div class="page-container">
            <div class="page-header">
                <h1>Training Dashboard</h1>
                <p>Switch between Student, Trainer and Recruiter views to manage enrollments, progress and internship placements.</p>
            </div>

            <div class="form-card" style="margin-bottom:1.25rem;">
                <label style="display:block;margin-bottom:8px;color:#d8b4fe">View as</label>
                <select id="dashboardRoleSelect" onchange="renderTrainingDashboard()" style="padding:8px;border-radius:6px;background:rgba(31,41,55,0.4);border:1px solid rgba(148,163,184,0.06);color:#fff">
                    <option value="student">Student</option>
                    <option value="trainer">Trainer</option>
                    <option value="recruiter">Recruiter</option>
                </select>
            </div>

            <div id="dashboardContent"></div>
        </div>
    </section>

    <!-- Analytics / Performance Page -->
    <section class="page" id="analytics">
        <div class="page-container">
            <div class="page-header">
                <h1>Performance Analytics</h1>
                <p>Personalized interview analytics, session history, and industry skill comparison.</p>
            </div>

            <div id="analyticsContainer"></div>
        </div>
    </section>

    <!-- Profile Builder Page -->
    <section class="page" id="profile">
        <div class="page-container">
            <div class="page-header">
                <h1>Build Your Dream Profile</h1>
                <p>Create a profile that showcases your real skills and achievements</p>
            </div>

            <!-- Progress Steps -->
            <div class="progress-steps">
                <div class="step active" data-step="1">
                    <div class="step-icon"><i class="fas fa-user"></i></div>
                    <span>Basic Info</span>
                </div>
                <div class="step-line"></div>
                <div class="step" data-step="2">
                    <div class="step-icon"><i class="fas fa-graduation-cap"></i></div>
                    <span>Education</span>
                </div>
                <div class="step-line"></div>
                <div class="step" data-step="3">
                    <div class="step-icon"><i class="fas fa-award"></i></div>
                    <span>Skills & Proofs</span>
                </div>
                <div class="step-line"></div>
                <div class="step" data-step="4">
                    <div class="step-icon"><i class="fas fa-check-circle"></i></div>
                    <span>Review</span>
                </div>
            </div>

            <div class="progress-bar">
                <div class="progress-fill" id="progressFill" style="width: 25%"></div>
            </div>

            <!-- Step Forms -->
            <div class="form-card">
                <!-- Step 1: Basic Info -->
                <div class="form-step active" id="step1">
                    <h2>Tell us about yourself</h2>
                    <div class="form-grid">
                        <div class="form-group">
                            <label>First Name</label>
                            <input id="firstNameInput" type="text" placeholder="Enter your first name">
                        </div>
                        <div class="form-group">
                            <label>Last Name</label>
                            <input id="lastNameInput" type="text" placeholder="Enter your last name">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Email</label>
                        <input id="emailInput" type="email" placeholder="your.email@example.com">
                    </div>
                    <div class="form-group">
                        <label>Phone Number</label>
                        <input id="phoneInput" type="tel" placeholder="+91 XXXXX XXXXX">
                    </div>
                    <div class="form-group">
                        <label>Location</label>
                        <input id="locationInput" type="text" placeholder="City, State">
                    </div>
                </div>

                <!-- Step 2: Education -->
                <div class="form-step" id="step2">
                    <h2>Your Educational Background</h2>
                    <div class="form-group">
                        <label>Highest Degree</label>
                        <select>
                            <option>Select your degree</option>
                            <option>B.Tech / B.E.</option>
                            <option>B.Sc</option>
                            <option>B.Com</option>
                            <option>B.A.</option>
                            <option>M.Tech / M.E.</option>
                            <option>M.Sc</option>
                            <option>MBA</option>
                            <option>Other</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Stream / Specialization</label>
                        <input type="text" placeholder="e.g., Computer Science, Commerce, Arts">
                    </div>
                    <div class="form-grid">
                        <div class="form-group">
                            <label>University / College</label>
                            <input type="text" placeholder="Name of institution">
                        </div>
                        <div class="form-group">
                            <label>Graduation Year</label>
                            <input type="text" placeholder="YYYY">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>CGPA / Percentage</label>
                        <input type="text" placeholder="e.g., 8.5 CGPA or 85%">
                    </div>
                </div>

                <!-- Step 3: Skills & Proofs -->
                <div class="form-step" id="step3">
                    <h2>Showcase Your Skills & Proofs</h2>
                    <div class="form-group">
                        <label>Your Skills</label>
                        <p class="help-text">Add skills that you're proficient in</p>
                        <div class="skill-input-group">
                            <input type="text" id="skillInput" placeholder="e.g., React, Python, Graphic Design">
                            <button class="btn btn-primary" onclick="addSkill()">
                                <i class="fas fa-plus"></i>
                            </button>
                        </div>
                        <div class="skills-container" id="skillsContainer"></div>
                    </div>

                    <div class="form-group" style="margin-top: 2rem;">
                        <label>Upload Proofs & Portfolio</label>
                        <p class="help-text">Upload certificates, project links, code repositories, etc.</p>
                            <div class="proof-grid">
                                <div class="proof-card" onclick="uploadProof('Certificate')">
                                    <i class="fas fa-award"></i>
                                    <h3>Certificates</h3>
                                    <p>Upload course certificates</p>
                                </div>
                                <div class="proof-card" onclick="uploadProof('Aadhaar')">
                                    <i class="fas fa-id-card"></i>
                                    <h3>Aadhaar Card</h3>
                                    <p>Upload your Aadhaar (front/back) — PDF or image</p>
                                </div>
                                <div class="proof-card" onclick="uploadProof('GitHub')">
                                    <i class="fas fa-code"></i>
                                    <h3>GitHub Link</h3>
                                    <p>Add repository links</p>
                                </div>
                                <div class="proof-card" onclick="uploadProof('Portfolio')">
                                    <i class="fas fa-palette"></i>
                                    <h3>Design Portfolio</h3>
                                    <p>Behance, Dribbble links</p>
                                </div>
                                <div class="proof-card" onclick="uploadProof('Document')">
                                    <i class="fas fa-file-alt"></i>
                                    <h3>Documents</h3>
                                    <p>Resume</p>
                                </div>
                                <div class="proof-card" onclick="addGenericProof()">
                                    <i class="fas fa-plus"></i>
                                    <h3>Add Proof</h3>
                                    <p>Upload your Marks Card...</p>
                                </div>
                            </div>
                        <div class="uploaded-proofs" id="uploadedProofs"></div>
                    </div>

                    <!-- Hidden file inputs for uploads -->
                    <input type="file" id="certificateInput" accept=".pdf,.jpg,.jpeg,.png" style="display: none;" onchange="handleFileUpload('Certificate', this)">
                    <input type="file" id="documentInput" accept=".pdf,.doc,.docx,.ppt,.pptx" style="display: none;" onchange="handleFileUpload('Document', this)">
                    <input type="file" id="genericFileInput" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.ppt,.pptx,video/*" style="display:none;" multiple onchange="handleGenericFileUpload(this)">
                    <input type="file" id="aadhaarInput" accept=".pdf,.jpg,.jpeg,.png" style="display:none;" onchange="handleFileUpload('Aadhaar', this)">
                </div>

                <!-- Step 4: Review -->
                <div class="form-step" id="step4">
                    <h2>Review Your Profile</h2>
                    <div class="success-message">
                        <i class="fas fa-check-circle"></i>
                        <h3>Profile Complete!</h3>
                        <p>Your profile is ready. Our AI will now analyze your skills and match you with the best job opportunities.</p>
                        <div class="success-buttons">
                            <button class="btn btn-primary">View My Profile</button>
                            <button class="btn btn-outline" onclick="navigateTo('jobs')">Find Jobs Now</button>
                        </div>
                    </div>

                    <div class="next-steps">
                        <h4>Next Steps:</h4>
                        <ul>
                            <li><i class="fas fa-check-circle"></i> Browse AI-matched job vacancies</li>
                            <li><i class="fas fa-check-circle"></i> Take mock interviews to improve</li>
                            <li><i class="fas fa-check-circle"></i> Connect with top companies</li>
                        </ul>
                    </div>
                </div>

                <!-- Navigation Buttons -->
                <div class="form-navigation">
                    <button class="btn btn-outline" id="prevBtn" onclick="previousStep()" style="display: none;">
                        Previous
                    </button>
                    <button class="btn btn-primary" id="nextBtn" onclick="nextStep()">
                        Next Step
                    </button>
                </div>
            </div>

            <!-- Help Section -->
            <div class="help-card">
                <i class="fas fa-video"></i>
                <div>
                    <h3>Need Help Creating Your Profile?</h3>
                    <p>Watch our step-by-step tutorial to learn how to create a profile that stands out and attracts top companies.</p>
                    <button class="btn btn-outline" id="watchTutorialBtn" onclick="openProfileTutorial()">Watch Tutorial</button>
                </div>
            </div>
        </div>
    </section>

    <!-- Jobs Page -->
    <section class="page" id="jobs">
        <div class="page-container">
            <div class="page-header">
                <div class="badge">
                    <i class="fas fa-sparkles"></i>
                    <span>AI-Powered Job Matching</span>
                </div>
                <h1>Jobs Matched to Your Skills</h1>
                <p>Our AI has analyzed your profile and found these perfect opportunities</p>
            </div>

            <!-- Search Bar -->
            <div class="search-bar">
                <i class="fas fa-search"></i>
                <input type="text" id="jobSearchInput" placeholder="Search jobs, companies, skills..." oninput="performSearchDebounced()" onkeyup="if(event.key === 'Enter') performSearch()">
                <button class="btn btn-outline" id="jobSearchBtn" onclick="performSearch()">
                    <i class="fas fa-search"></i> Search
                </button>
                <button class="btn btn-outline" id="openFiltersBtn" onclick="openFiltersModal()">
                    <i class="fas fa-filter"></i> Filters
                </button>
            </div>

            <!-- Stats -->
            <div class="job-stats">
                <div class="stat-card">
                    <i class="fas fa-briefcase"></i>
                    <div>
                        <div class="stat-number">127</div>
                        <div class="stat-label">Matched Jobs</div>
                    </div>
                </div>
                <div class="stat-card">
                    <i class="fas fa-chart-line"></i>
                    <div>
                        <div class="stat-number">95%</div>
                        <div class="stat-label">Avg Match Score</div>
                    </div>
                </div>
                <div class="stat-card">
                    <i class="fas fa-heart"></i>
                    <div>
                        <div class="stat-number" id="savedJobsCount">0</div>
                        <div class="stat-label">Saved Jobs</div>
                    </div>
                </div>
            </div>

            <!-- Job Listings -->
            <div class="job-listings" id="jobListings">
                <!-- Jobs will be dynamically inserted here -->
            </div>

            <div class="load-more">
                <button class="btn btn-outline" id="loadMoreJobsBtn" onclick="loadMoreJobs()">Load More Jobs</button>
            </div>

            <!-- AI Suggestion -->
            <div class="ai-suggestion">
                <i class="fas fa-sparkles"></i>
                <div>
                    <h3>AI Tip: Improve Your Match Score</h3>
                    <p>Adding certifications in "Advanced Excel" and "Data Visualization" could increase your match score for Business Analyst roles by 12%!</p>
                    <button class="btn btn-outline" onclick="navigateTo('profile')">Update Profile</button>
                </div>
            </div>
        </div>
    </section>

    <!-- Mock Interview Page -->
    <section class="page" id="interview">
        <div class="page-container">
            <div class="page-header">
                <h1>AI Mock Interview</h1>
                <p>Practice your interview skills and get personalized feedback to improve</p>
            </div>

            <div class="interview-modes" id="interviewModes">
                <div class="interview-mode" onclick="startInterview('text')">
                    <i class="fas fa-comment-alt"></i>
                    <h3>Text Interview</h3>
                    <p>Type your answers and get instant AI feedback</p>
                    <span class="mode-badge">Beginner Friendly</span>
                </div>
                <div class="interview-mode" onclick="startInterview('audio')">
                    <i class="fas fa-microphone"></i>
                    <h3>Audio Interview</h3>
                    <p>Speak your answers and improve your communication</p>
                    <span class="mode-badge">Intermediate</span>
                </div>
                <div class="interview-mode" onclick="startInterview('video')">
                    <i class="fas fa-video"></i>
                    <h3>Video Interview</h3>
                    <p>Full interview experience with body language analysis</p>
                    <span class="mode-badge">Advanced</span>
                </div>
            </div>

            <div class="interview-features">
                <div class="feature-card">
                    <i class="fas fa-bullseye"></i>
                    <h3>Personalized Questions</h3>
                    <p>Questions tailored to your profile and target job roles</p>
                </div>
                <div class="feature-card">
                    <i class="fas fa-chart-line"></i>
                    <h3>Real-time Feedback</h3>
                    <p>Get instant AI-powered feedback on your answers</p>
                </div>
                <div class="feature-card">
                    <i class="fas fa-award"></i>
                    <h3>Performance Analytics</h3>
                    <p>Track your improvement over multiple practice sessions</p>
                </div>
                <div class="feature-card">
                    <i class="fas fa-check-circle"></i>
                    <h3>Industry Standards</h3>
                    <p>Questions based on real interview patterns from top companies</p>
                </div>
            </div>
        </div>
    </section>

    <!-- Contact HR Page (replaces Success Stories) -->
    <section class="page" id="success">
        <div class="page-container">
            <div class="page-header">
                <div class="badge">
                    <i class="fas fa-user-tie"></i>
                    <span>Contact Company </span>
                </div>
                <h1>Message Company </h1>
                <p>Connect directly with the representative for a job posting to ask about role details, interview timelines, and clarifications.</p>
            </div>

            <!-- Simple filters / quick-search for companies -->
            <div style="margin-bottom:1.5rem;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <input id="hrSearchInput" type="text" placeholder="Search companies or job titles..." style="flex:1;padding:8px;border-radius:6px;background:rgba(31,41,55,0.4);border:1px solid rgba(148,163,184,0.08);color:#fff" oninput="renderHRPage()">
                <button class="btn btn-outline" onclick="renderHRPage()">Search</button>
            </div>

            <!-- HR contacts / job listings (filtered view) -->
            <div id="hrContactsContainer" class="job-listings">
                <!-- Populated by JS: list of companies and a Message HR button per job -->
            </div>

            <!-- HR Chat Modal will be injected into the body when opened -->
            <div id="hrChatModalContainer"></div>
        </div>
    </section>

    <!-- face-api.js (expressions & face landmarks) loaded from CDN. Models are loaded dynamically by the app; for production host models locally or configure FACE_API_MODEL_URL -->
    <script defer src="https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/dist/face-api.min.js"></script>
    <script src="script.js"></script>
</body>
</html>