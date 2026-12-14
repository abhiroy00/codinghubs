export const PROGRAMS = [
  {
    name: "AI & Machine Learning",
    slug: "ai-machine-learning",
    category: "AI & Data",
    icon: "i-spark",
    skills: ["Python", "Machine learning", "AI applications"],
  },
  {
    name: "Full Stack Development",
    slug: "full-stack-development",
    category: "Development",
    icon: "i-code",
    skills: ["Frontend", "Backend", "APIs"],
  },
  {
    name: "Data Science & Analytics",
    slug: "data-science-analytics",
    category: "AI & Data",
    icon: "i-line",
    skills: ["Python", "SQL", "Dashboards"],
  },
  {
    name: "Cloud & DevOps",
    slug: "cloud-devops",
    category: "Platform",
    icon: "i-layers",
    skills: ["Cloud", "Docker", "Automation"],
  },
  {
    name: "UI/UX & Frontend",
    slug: "ui-ux-frontend",
    category: "Design",
    icon: "i-code",
    skills: ["Figma", "HTML & CSS", "JavaScript"],
  },
] as const;

export const FAQS = [
  [
    "How long does the internship last?",
    "Most tracks run for around two to three months. The team confirms the schedule and milestones for your selected track and batch before you begin.",
  ],
  [
    "Can I join remotely or in person?",
    "Most tracks can be completed remotely. AI and machine learning or full stack learners can ask about a hybrid option at the Netaji Subhash Place centre in Pitampura, Delhi.",
  ],
  [
    "Who can apply?",
    "College students, final-year learners, recent graduates and people changing careers can enquire. The starting requirements depend on the track you choose.",
  ],
  [
    "Which internship tracks are available?",
    "Choose from AI and machine learning, full stack development, data science and analytics, cloud and DevOps, or UI/UX and frontend.",
  ],
  [
    "Is a stipend available?",
    "A performance-based stipend may be available for selected candidates. Ask the team for the current written terms for your track before you accept a place.",
  ],
  [
    "Will I receive a certificate?",
    "Learners who meet the agreed completion requirements receive a certificate. The team can explain the issue and online verification process before the programme starts.",
  ],
  [
    "What kind of work will I do?",
    "You will practise track-specific tasks with mentor feedback and work toward a project you can explain and include in your portfolio or GitHub profile.",
  ],
  [
    "How do I apply?",
    "Choose a track and preferred duration in the enquiry form. The team will contact you to discuss your background, schedule and programme details. You can also call +91 84488 11320.",
  ],
];

export const PROGRAM_DETAILS: Record<string, { focus: string; project: string; preparation: string }> = {
  "ai-machine-learning": {
    focus: "Explore how data and machine learning can support a useful product. Practise building, checking and clearly explaining an AI workflow.",
    project: "A supervised AI or machine-learning feature with a documented evaluation.",
    preparation: "Talk through your Python, mathematics and programming experience.",
  },
  "full-stack-development": {
    focus: "Connect a responsive interface with application logic, APIs and a database. Work in small steps and review how each part fits together.",
    project: "A working web application with a clear user flow and documented setup.",
    preparation: "Share what you have tried with HTML, CSS, JavaScript or a backend language.",
  },
  "data-science-analytics": {
    focus: "Move from a practical question to useful analysis. Work with data, choose an appropriate approach and communicate what the results do and do not show.",
    project: "An analysis report or dashboard built from a suitable dataset.",
    preparation: "Discuss your spreadsheet, SQL, Python and statistics background.",
  },
  "cloud-devops": {
    focus: "Learn how applications are configured, deployed and monitored. Practise cloud and automation workflows in a supervised environment.",
    project: "A small deployment with an understandable build and release workflow.",
    preparation: "Talk about your command-line, networking and operating-system experience.",
  },
  "ui-ux-frontend": {
    focus: "Turn user needs into clear screens, then bring those designs to life with accessible, responsive frontend work.",
    project: "A tested page or product flow with its design decisions documented.",
    preparation: "Share your experience with visual design, Figma, HTML or CSS.",
  },
};

export const TRAINING_STAGES = [
  {
    label: "Onboard",
    title: "Set a useful starting point",
    description: "Choose a track, get the working environment ready and agree on a focused problem to explore with your mentor.",
    items: ["Review your starting skills", "Set up tools and a repository", "Agree on a project brief"],
  },
  {
    label: "Practise",
    title: "Build confidence through guided work",
    description: "Use short exercises and examples to learn the concepts your selected project will rely on.",
    items: ["Work through track exercises", "Capture questions and findings", "Get feedback as you learn"],
  },
  {
    label: "Apply",
    title: "Connect skills into a workflow",
    description: "Bring the important parts together with appropriate sample data and a sequence of manageable tasks.",
    items: ["Break work into small tasks", "Use suitable sample data", "Record implementation choices"],
  },
  {
    label: "Test",
    title: "Check the details that matter",
    description: "Try expected and edge-case behaviour, then review quality, accessibility, privacy or security for your track.",
    items: ["Check behaviour and edge cases", "Review quality and usability", "Note limitations"],
  },
  {
    label: "Improve",
    title: "Use review to make it stronger",
    description: "Walk a mentor through your decisions, apply feedback and show what changed between iterations.",
    items: ["Explain your approach", "Use mentor feedback", "Track improvements"],
  },
  {
    label: "Present",
    title: "Prepare work you can demonstrate",
    description: "Organise a README, useful screenshots or a demo, and describe the outcome along with its constraints and next steps.",
    items: ["Prepare a clear project README", "Capture a demo or screenshots", "Present your work and next steps"],
  },
];

export const PROJECT_DIRECTIONS = [
  {
    title: "CRM & business dashboards",
    category: "Business software",
    description: "Organise leads and customer follow-ups, then turn activity into a useful operations view.",
    tags: ["CRM development", "Mentor-guided", "Portfolio project"],
  },
  {
    title: "AI assistants & chatbots",
    category: "AI applications",
    description: "Create a helpful question-and-answer flow and review the quality of its responses.",
    tags: ["AI & automation", "Mentor-guided", "Portfolio project"],
  },
  {
    title: "Websites & web applications",
    category: "Web development",
    description: "Connect responsive screens, application logic, APIs and data into a working experience.",
    tags: ["Web development", "Mentor-guided", "Portfolio project"],
  },
  {
    title: "Business process tools",
    category: "Software engineering",
    description: "Build a focused workflow for inventory, attendance, reporting or another operational need.",
    tags: ["Software engineering", "Mentor-guided", "Portfolio project"],
  },
  {
    title: "Voice and calling agents",
    category: "Voice AI",
    description: "Prototype a conversation flow for enquiries, appointments or follow-ups with clear checks.",
    tags: ["Voice AI", "Mentor-guided", "Portfolio project"],
  },
];

export const TECHNOLOGIES = [
  { name: "Python", short: "Py", color: "#3776AB" },
  { name: "PyTorch", short: "Pt", color: "#EE4C2C" },
  { name: "Hugging Face", short: "HF", color: "#FFB400" },
  { name: "OpenAI", short: "AI", color: "#10A37F" },
  { name: "React", short: "Re", color: "#149ECA" },
  { name: "Node.js", short: "Nd", color: "#3C873A" },
  { name: "MongoDB", short: "Mo", color: "#47A248" },
  { name: "Django", short: "Dj", color: "#0C4B33" },
  { name: ".NET", short: ".N", color: "#512BD4" },
  { name: "Pandas", short: "Pd", color: "#150458" },
  { name: "Power BI", short: "BI", color: "#D8A200" },
  { name: "Scikit-learn", short: "Sk", color: "#F7931E" },
  { name: "AWS", short: "AW", color: "#DD8500" },
  { name: "Azure", short: "Az", color: "#0078D4" },
  { name: "Docker", short: "Do", color: "#2496ED" },
  { name: "Kubernetes", short: "K8", color: "#326CE5" },
  { name: "Figma", short: "Fg", color: "#A259FF" },
  { name: "HTML5", short: "H5", color: "#E34F26" },
  { name: "CSS3", short: "C3", color: "#1572B6" },
  { name: "JavaScript", short: "JS", color: "#D4A700" },
  { name: "Git", short: "Gt", color: "#F05032" },
  { name: "GitHub", short: "Gh", color: "#171515" },
] as const;

export const BENEFITS = [
  { title: "Verified Certificate", text: "A certificate from Coding Hubs School of AI that you can verify on our website." },
  { title: "Mentor Guidance", text: "Guidance and code reviews from mentors while you work on your track." },
  { title: "Real Projects", text: "Project-based work that goes into your portfolio and GitHub." },
  { title: "Stipend", text: "A performance-based stipend is available for selected candidates." },
  { title: "LinkedIn Recommendation", text: "A LinkedIn recommendation from your mentor based on your work." },
  { title: "Placement Support", text: "Resume reviews, mock interviews and placement assistance." },
];
