export const PROGRAMS = [
  {
    name: "Python Development",
    slug: "python-training-course",
    category: "Development",
    icon: "i-code",
    skills: ["Python", "Programming", "Application development"],
  },
  {
    name: "Java Full Stack",
    slug: "java-full-stack-developer-gen-ai",
    category: "Development",
    icon: "i-code",
    skills: ["Java", "Backend", "Web applications"],
  },
  {
    name: "MERN & Web Development",
    slug: "mern-stack",
    category: "Development",
    icon: "i-code",
    skills: ["React", "Node.js", "MongoDB"],
  },
  {
    name: "Data Analytics",
    slug: "data-analytics",
    category: "Analytics",
    icon: "i-line",
    skills: ["Excel", "SQL", "Dashboards"],
  },
  {
    name: "Data Science & Machine Learning",
    slug: "data-science",
    category: "Data science",
    icon: "i-line",
    skills: ["Python", "Statistics", "Machine learning"],
  },
  {
    name: "AI & Generative AI",
    slug: "generative-ai",
    category: "Artificial intelligence",
    icon: "i-spark",
    skills: ["AI applications", "Prompting", "AI workflows"],
  },
  {
    name: "Cloud & DevOps",
    slug: "cloud-devops-automation",
    category: "Cloud & operations",
    icon: "i-layers",
    skills: ["Cloud", "Deployment", "Automation"],
  },
  {
    name: "Cyber Security",
    slug: "cyber-security-gen-ai",
    category: "Security",
    icon: "i-shield",
    skills: ["Networks", "Security fundamentals", "Risk"],
  },
];
export const FAQS = [
  [
    "Who can enquire?",
    "College students, final-year students, diploma holders and freshers can enquire. Eligibility depends on the technology and your current skills. Non-IT graduates can discuss suitable foundation options.",
  ],
  [
    "Is this paid training or a stipend-based internship?",
    "Confirm the terms for your chosen program. In fee-based training, you pay a training fee. In a stipend-based internship, you receive a stipend. Ask for the written details before enrolling.",
  ],
  [
    "Can I use this for college industrial training?",
    "Check your college’s approval and documentation requirements, then confirm the training scope, attendance, project evaluation and certificate requirements with the team.",
  ],
];

export const PROGRAM_DETAILS: Record<string, { focus: string; project: string; preparation: string }> = {
  'python-training-course': { focus: 'Turn programming fundamentals into small, useful applications. Start with readable code, then explore how to structure and test it.', project: 'A task automation tool or a small Python application.', preparation: 'Discuss your programming experience and comfort with basic logic.' },
  'java-full-stack-developer-gen-ai': { focus: 'Explore how a web application connects its interface, backend and database. Build an understanding of the whole request lifecycle.', project: 'A web application with a Java backend and a database.', preparation: 'Discuss Java fundamentals, object-oriented programming and web basics.' },
  'mern-stack': { focus: 'Connect a React interface to a Node.js backend. Learn to think about components, APIs and the data moving between them.', project: 'A full stack web application with a React interface.', preparation: 'Discuss your HTML, CSS and JavaScript experience.' },
  'data-analytics': { focus: 'Move from raw data to a clear explanation. Explore spreadsheets, SQL queries and dashboards that answer practical questions.', project: 'An analysis report and dashboard built from a public dataset.', preparation: 'Discuss spreadsheet skills and the kinds of questions you want to investigate.' },
  'data-science': { focus: 'Explore the relationship between data, statistics and models. Practise explaining your assumptions and evaluating results.', project: 'A prediction experiment with a documented evaluation.', preparation: 'Discuss Python, basic statistics and your current mathematics background.' },
  'generative-ai': { focus: 'Understand how AI applications are put together. Explore prompting, workflows and the checks that make their outputs useful.', project: 'An AI-assisted workflow with clear input and output checks.', preparation: 'Discuss your programming background and the AI tools you have tried.' },
  'cloud-devops-automation': { focus: 'Explore how applications move from a development environment to a running service. Connect deployment, configuration and automation.', project: 'A small application deployment with a documented workflow.', preparation: 'Discuss operating system, networking and command-line fundamentals.' },
  'cyber-security-gen-ai': { focus: 'Build a foundation in networks, risk and security practices. Discuss a supervised, authorised environment for practical exercises.', project: 'A security review of an authorised practice environment.', preparation: 'Discuss networking fundamentals and your current technical experience.' },
}

export const TRAINING_STAGES = [
  { label: 'Understand', title: 'Start with the foundations', description: 'Discuss what you already know and identify the concepts your chosen technology depends on. A clear starting point makes practice more useful.', items: ['Review your current skills', 'Identify prerequisites', 'Agree on learning priorities'] },
  { label: 'Practise', title: 'Practise with intention', description: 'Work through exercises, ask questions and explain your approach. Focus on understanding the decisions behind a solution.', items: ['Work through practical exercises', 'Debug and improve your approach', 'Keep notes on what you learn'] },
  { label: 'Build', title: 'Bring the pieces together', description: 'Discuss a project that fits your level and training scope. Break it into small milestones and keep track of the decisions you make.', items: ['Confirm a suitable project scope', 'Build in manageable milestones', 'Document your work'] },
  { label: 'Review', title: 'Show the work. Explain the why.', description: 'Walk through your project, discuss limitations and review it against the agreed requirements. Confirm attendance, evaluation and documentation requirements with the team.', items: ['Demonstrate your implementation', 'Explain decisions and limitations', 'Confirm completion requirements'] },
]
