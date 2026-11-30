export interface ModuleItem {
  number: string;
  title: string;
  topics: string[];
}

export interface TrackData {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  videoHours: string;
  enrollments: string;
  reviewers: string;
  viewers: string;
  ratingText: string;
  whatYoullLearn: string[];
  highlights: {
    title: string;
    description: string;
  }[];
  modules: ModuleItem[];
}

export const TRACKS_DATA: Record<string, TrackData> = {
  'full-stack': {
    slug: 'full-stack',
    title: 'Full-Stack Web Engineering',
    subtitle: 'From frontend UI to distributed cloud backends with React 19, Next.js, Node.js, and PostgreSQL.',
    description: 'Master full-stack engineering from the ground up. Learn how to architect modern user interfaces, build secure REST & GraphQL APIs, manage databases with Prisma ORM, and deploy production apps with CI/CD.',
    videoHours: '28+ hours on demand video',
    enrollments: '16,400+',
    reviewers: '420+',
    viewers: '48,000+',
    ratingText: '16,000+ Students Enrolled',
    whatYoullLearn: [
      'Modern TypeScript & JavaScript ESNext core concepts and asynchronous programming.',
      'React 19 architecture, Server Components, client-side state with Zustand & Redux.',
      'Backend engineering with Node.js, Express, NestJS, and JWT authentication.',
      'Relational database architecture, migrations, and indexing with PostgreSQL & Prisma.',
      'Multi-tenant authentication, session management, and role-based access control.',
      'Containerization with Docker, automated CI/CD pipelines, and cloud edge deployment.',
    ],
    highlights: [
      { title: 'Live Mentorship Sessions', description: 'Weekly dynamic live classrooms with screen sharing and direct code review.' },
      { title: 'Seasoned Industry Mentors', description: 'Personal guidance from engineers building real-world enterprise software.' },
      { title: 'Production Capstone Projects', description: 'Build and ship 3 portfolio-ready repositories evaluated on GitHub.' },
      { title: 'Career & Placement Training', description: 'Resume audits, technical mock interviews, and system design defense.' },
    ],
    modules: [
      {
        number: 'Module 1',
        title: 'Web Foundations & Modern TypeScript',
        topics: [
          'Semantic HTML5 & Accessibility (a11y) Standards',
          'Modern CSS Grid, Flexbox & Responsive Breakpoints',
          'TypeScript Strict Mode, Generics, and Utility Types',
          'ESNext Features: Promises, Async/Await & Event Loop',
        ],
      },
      {
        number: 'Module 2',
        title: 'React 19 Core & Component Systems',
        topics: [
          'JSX Compilation, Virtual DOM & Reconciliation',
          'Custom Hooks, useActionState, useOptimistic & use()',
          'Component Composition & Reusable Design Systems',
          'Tailwind CSS Integration & Micro-Interactions',
        ],
      },
      {
        number: 'Module 3',
        title: 'State Management & Client Architecture',
        topics: [
          'Zustand Lightweight State Machines',
          'Redux Toolkit & RTK Query Data Caching',
          'Client-Side Routing with React Router 7',
          'Form Validation with React Hook Form & Zod',
        ],
      },
      {
        number: 'Module 4',
        title: 'Next.js App Router & Server Architecture',
        topics: [
          'React Server Components (RSC) vs Client Components',
          'Server Actions & Zero-API Data Mutations',
          'Dynamic Routing, Nested Layouts & Route Groups',
          'Incremental Static Regeneration (ISR) & Edge Caching',
        ],
      },
      {
        number: 'Module 5',
        title: 'Backend Engineering with Node.js & APIs',
        topics: [
          'RESTful API Architecture & HTTP Status Contracts',
          'Express & NestJS Modular Controllers and Providers',
          'Middleware Pipelines, Rate Limiting & Input Sanitization',
          'JWT Token Signing, Refresh Tokens & Cookie Security',
        ],
      },
      {
        number: 'Module 6',
        title: 'Database Architecture with PostgreSQL & Prisma',
        topics: [
          'Relational Schema Modeling & Foreign Key Constraints',
          'Prisma ORM Client, Migrations & Seed Scripts',
          'SQL Query Optimization, Indexes & Connection Pooling',
          'Transactions, Aggregations & Complex Joins',
        ],
      },
      {
        number: 'Module 7',
        title: 'Real-Time Communication & WebSockets',
        topics: [
          'Socket.io & Native WebSocket Server Setup',
          'Real-Time Chat Rooms & Online Presence Detection',
          'WebRTC Peer-to-Peer Audio & Video Streaming',
          'Event-Driven Messaging & Pub/Sub Patterns',
        ],
      },
      {
        number: 'Module 8',
        title: 'Docker, CI/CD & Cloud Infrastructure',
        topics: [
          'Multi-Stage Dockerfiles for Next.js & Node.js',
          'Docker Compose Multi-Container Orchestration',
          'GitHub Actions Automated Lint, Test & Build Workflows',
          'Cloud Deployment to AWS, Cloudflare CDN & Vercel',
        ],
      },
      {
        number: 'Module 9',
        title: 'Production Capstone Engineering',
        topics: [
          'Architecture Blueprint & Database Entity Diagram',
          'End-to-End Implementation with Real-Time Features',
          'Security Audit, Penetration Check & Load Testing',
          'Final Faculty Board Review & Repository Certification',
        ],
      },
    ],
  },

  'ai-ml': {
    slug: 'ai-ml',
    title: 'Data Science & Artificial Intelligence',
    subtitle: 'Explore the fundamentals of Data Science and Modern AI using Python, PyTorch, LangChain, and LLMs.',
    description: 'Explore the fundamentals of Data Science and AI using Python. From basics to advanced concepts, this comprehensive program equips learners with the skills needed for real-world applications in the field of Data Science and Machine Learning.',
    videoHours: '24+ hours on demand video',
    enrollments: '13,000+',
    reviewers: '300+',
    viewers: '35,000+',
    ratingText: '13,000+ Students Enrolled',
    whatYoullLearn: [
      'Covering Python fundamentals to Data Science methodologies and matrix algebra.',
      'Supervised and Unsupervised machine learning algorithms covered extensively.',
      'Hands-on practice with Python Notebooks, Pandas, NumPy, and Scikit-Learn.',
      'Apply learned concepts in real-world scenarios like Census Income Prediction and Temperature Forecasting.',
      'Build and train Deep Learning neural networks with PyTorch and GPU acceleration.',
      'Deploy modern Large Language Model (LLM) agents with LangChain, RAG, and Vector DBs.',
    ],
    highlights: [
      { title: 'Live Interactive Sessions', description: 'Dynamic live classes for interactive problem solving and algorithmic reasoning.' },
      { title: 'Expert ML Instructors', description: 'Guidance from seasoned data science practitioners ensures real-world mastery.' },
      { title: 'Project-Based Learning', description: 'Practical learning through engaging predictive models and production datasets.' },
      { title: 'Placement & Interview Prep', description: 'Technical ML coding questions, Kaggle problem strategies, and portfolio design.' },
    ],
    modules: [
      {
        number: 'Module 1',
        title: 'Introduction to Data Science & Ecosystem',
        topics: [
          'Data Science Lifecycle & Industry Workflows',
          'Python Environment Setup & Jupyter Notebooks',
          'Variables, Expressions, Operators & Memory Model',
          'Data Types: Lists, Tuples, Sets & Dictionaries',
        ],
      },
      {
        number: 'Module 2',
        title: 'Python Programming Essentials',
        topics: [
          'Control Structures: Conditionals, Loops & Comprehensions',
          'Functional Programming: Lambda, Map, Filter, Reduce',
          'Object-Oriented Programming: Classes, Objects & Inheritance',
          'Exception Handling, File I/O & SQL Database Connectivity',
        ],
      },
      {
        number: 'Module 3',
        title: 'Scientific Computing with NumPy',
        topics: [
          'N-Dimensional Array Creation & Indexing',
          'Vectorized Math, Broadcasting & Linear Algebra',
          'Statistical Aggregations: Mean, Variance & Standard Deviation',
          'Performance Optimization with C-Speed Vector Operations',
        ],
      },
      {
        number: 'Module 4',
        title: 'Data Wrangling & Analysis with Pandas',
        topics: [
          'Series & DataFrame Data Structures',
          'Data Ingestion from CSV, JSON, SQL & Parquet Files',
          'Filtering, GroupBy Aggregations & Pivot Tables',
          'Handling Missing Values, Duplicates & Outliers',
        ],
      },
      {
        number: 'Module 5',
        title: 'Data Visualization & Exploratory Data Analysis',
        topics: [
          'Statistical Charting with Matplotlib & Seaborn',
          'Distribution Plots, Correlation Heatmaps & Pairplots',
          'Feature Distribution Analysis & Skewness Correction',
          'Interactive Data Dashboards with Plotly',
        ],
      },
      {
        number: 'Module 6',
        title: 'Supervised Machine Learning Algorithms',
        topics: [
          'Linear Regression, Ridge & Lasso Regularization',
          'Logistic Regression & Binary Classification Metrics',
          'Decision Trees, Entropy & Information Gain',
          'Random Forests & Gradient Boosting (XGBoost / LightGBM)',
        ],
      },
      {
        number: 'Module 7',
        title: 'Unsupervised Learning & Dimensionality Reduction',
        topics: [
          'K-Means Clustering & Elbow Method Evaluation',
          'Hierarchical Clustering & Dendrogram Analysis',
          'Principal Component Analysis (PCA) for Dimension Reduction',
          'Anomaly Detection & Density-Based Clustering (DBSCAN)',
        ],
      },
      {
        number: 'Module 8',
        title: 'Deep Learning with PyTorch',
        topics: [
          'Tensors, Autograd & Computation Graphs',
          'Building Multi-Layer Perceptrons (MLP) from Scratch',
          'Loss Functions, Optimizers (Adam, SGD) & Backpropagation',
          'Convolutional Neural Networks (CNN) for Computer Vision',
        ],
      },
      {
        number: 'Module 9',
        title: 'Large Language Models (LLMs) & RAG',
        topics: [
          'Transformer Architecture: Self-Attention & Embeddings',
          'OpenAI & Gemini API Integration for Production Apps',
          'Retrieval-Augmented Generation (RAG) with Vector Databases',
          'Autonomous Agentic Workflows with LangChain',
        ],
      },
      {
        number: 'Module 10',
        title: 'Training Projects & Production Capstone',
        topics: [
          'Project 1: Census Income Classification Model',
          'Project 2: Temperature & Demand Forecasting Pipeline',
          'Project 3: Production LLM Document Q&A Agent',
          'Final Evaluation & Code Repository Verification',
        ],
      },
    ],
  },

  'cloud-devops': {
    slug: 'cloud-devops',
    title: 'Cloud Architecture & DevOps',
    subtitle: 'Master Linux, Docker, Kubernetes, Terraform, and CI/CD automation for resilient enterprise cloud infrastructure.',
    description: 'Learn the principles of enterprise DevOps and Cloud Architecture. Master Linux administration, multi-stage Docker containerization, Kubernetes cluster management, infrastructure-as-code with Terraform, and zero-downtime CI/CD deployment.',
    videoHours: '22+ hours on demand video',
    enrollments: '11,200+',
    reviewers: '280+',
    viewers: '31,000+',
    ratingText: '11,000+ Students Enrolled',
    whatYoullLearn: [
      'Master Linux kernel utilities, shell scripting, and TCP/IP network troubleshooting.',
      'Containerize microservices with Docker, multi-stage builds, and Docker Compose.',
      'Automate cloud infrastructure provisioning using declarative Terraform scripts.',
      'Architect, deploy, and scale containerized services across Kubernetes clusters.',
      'Build automated continuous integration & continuous deployment pipelines with GitHub Actions.',
      'Configure enterprise observability, alerting, and log analysis with Prometheus & Grafana.',
    ],
    highlights: [
      { title: 'Hands-on Cloud Labs', description: 'Direct access to cloud sandboxes and live cluster environments.' },
      { title: 'DevOps Architects', description: 'Instructors with deep experience scaling high-traffic cloud infrastructure.' },
      { title: 'Real-World Production Scenarios', description: 'Simulated disaster recovery, cluster failovers, and auto-scaling.' },
      { title: 'Industry Certifications Guidance', description: 'Preparation for AWS Solutions Architect and CKA exams.' },
    ],
    modules: [
      {
        number: 'Module 1',
        title: 'Linux Systems & Network Foundations',
        topics: [
          'Linux Filesystem Hierarchy, Permissions & User Access',
          'Process Management, Signals & Resource Telemetry',
          'Bash Shell Scripting & Automated Cron Jobs',
          'Networking: DNS Resolution, SSH Keys, Firewalls & iptables',
        ],
      },
      {
        number: 'Module 2',
        title: 'Docker Containerization Fundamentals',
        topics: [
          'Container Architecture vs Hypervisor Virtualization',
          'Writing Efficient Multi-Stage Dockerfiles',
          'Volume Mounts, Persistent Storage & Bind Mounts',
          'Docker Bridge Networks & Container DNS Resolution',
        ],
      },
      {
        number: 'Module 3',
        title: 'Docker Compose & Multi-Service Stacks',
        topics: [
          'Declarative Compose YAML Syntax & Environment Injection',
          'Orchestrating Frontend, Backend, Redis & PostgreSQL',
          'Healthchecks, Restart Policies & Dependency Ordering',
          'Local Development vs Production Image Optimization',
        ],
      },
      {
        number: 'Module 4',
        title: 'CI/CD Pipelines with GitHub Actions',
        topics: [
          'Workflow Triggers, Events, Jobs & Matrix Strategies',
          'Automated Linting, Unit Testing & Security Scanning',
          'Building, Tagging & Pushing Images to Docker Hub / ECR',
          'Automated Zero-Downtime Deployments via SSH & Webhooks',
        ],
      },
      {
        number: 'Module 5',
        title: 'Infrastructure as Code (IaC) with Terraform',
        topics: [
          'Declarative HCL Syntax, Providers & Resource Blocks',
          'Terraform State Management, Locking & Remote Backends',
          'Reusable Modules, Input Variables & Output Values',
          'Provisioning Cloud VPCs, Subnets, EC2 & RDS Instances',
        ],
      },
      {
        number: 'Module 6',
        title: 'Kubernetes Core Architecture',
        topics: [
          'Control Plane & Worker Node Components (Kubelet, Kube-Proxy)',
          'Pod Specifications, ReplicaSets & Deployments',
          'Service Types: ClusterIP, NodePort & LoadBalancer',
          'Ingress Controllers, SSL Termination & Host Routing',
        ],
      },
      {
        number: 'Module 7',
        title: 'Kubernetes Advanced Operations',
        topics: [
          'ConfigMaps, Secrets Management & Vault Integration',
          'PersistentVolume (PV) & PersistentVolumeClaim (PVC)',
          'Horizontal Pod Autoscaler (HPA) & Cluster Autoscaling',
          'Helm Charts Packaging, Templating & Release Management',
        ],
      },
      {
        number: 'Module 8',
        title: 'Cloud Observability with Prometheus & Grafana',
        topics: [
          'Metric Types: Counters, Gauges, Histograms & Summaries',
          'Node Exporter, cAdvisor & Metric Scrape Configurations',
          'Building Executive Grafana Dashboards & Visualizations',
          'Configuring Alertmanager Rules & Slack/Email Notifications',
        ],
      },
      {
        number: 'Module 9',
        title: 'Production Infrastructure Capstone',
        topics: [
          'End-to-End GitOps Pipeline Provisioning on AWS',
          'Chaos Engineering & Simulated Pod Failure Recovery',
          'Cost Optimization, Cloud Security Audit & Hardening',
          'Final Infrastructure Defense & Faculty Evaluation',
        ],
      },
    ],
  },

  'dsa': {
    slug: 'dsa',
    title: 'Data Structures & Algorithms',
    subtitle: 'Master algorithmic problem solving, pattern recognition, and system design for top tech interviews.',
    description: 'Crack coding interviews with complete confidence. This curriculum covers essential to advanced data structures, algorithmic paradigms, LeetCode patterns, complexity analysis, and scalable system design principles.',
    videoHours: '20+ hours on demand video',
    enrollments: '18,500+',
    reviewers: '510+',
    viewers: '56,000+',
    ratingText: '18,000+ Students Enrolled',
    whatYoullLearn: [
      'Master time and space complexity with Big-O mathematical rigor.',
      'Implement linear structures: Linked Lists, Stacks, Queues, and Monotonic variants.',
      'Traverse hierarchical structures: Binary Trees, BSTs, Heaps, and Tries.',
      'Graph traversal mastery: BFS, DFS, Dijkstra, Bellman-Ford, and Topological Sort.',
      '1D and 2D Dynamic Programming tabulation, memoization, and interval patterns.',
      'System design basics: Load balancers, caching layers, and database sharding.',
    ],
    highlights: [
      { title: 'Interactive Problem Solving', description: 'Step-by-step logic breakdown with animated memory visualizations.' },
      { title: 'FAANG Interview Veterans', description: 'Mentors who have passed and conducted top-tier technical interviews.' },
      { title: '150+ Curated Problems', description: 'Covering essential LeetCode and competitive programming archetypes.' },
      { title: 'Live Mock Interviews', description: 'Timed 1-on-1 mock interviews with real-time feedback and grading.' },
    ],
    modules: [
      {
        number: 'Module 1',
        title: 'Complexity Analysis & Math Foundations',
        topics: [
          'Asymptotic Notations: Big-O, Big-Omega & Big-Theta',
          'Space vs Time Tradeoffs & Memory Allocation',
          'Bit Manipulation: XOR Tricks, Masks & Power of Two',
          'Basic Math for DSA: GCD, Prime Sieve & Modular Arithmetic',
        ],
      },
      {
        number: 'Module 2',
        title: 'Arrays, Two Pointers & Sliding Window',
        topics: [
          'Two Pointer Convergence & Collision Patterns',
          'Fixed vs Dynamic Sliding Window Optimization',
          'Prefix Sums, Kadane Algorithm & Maximum Subarray',
          'Sorting Algorithms: QuickSort, MergeSort & In-Place Swaps',
        ],
      },
      {
        number: 'Module 3',
        title: 'Linked Lists & Pointer Manipulation',
        topics: [
          'Singly, Doubly & Circular Linked List Implementations',
          'Fast & Slow Pointers (Floyd Cycle Detection)',
          'In-Place Reversal, Merging Sorted Lists & K-Group Reversals',
          'Copying Lists with Random Pointers',
        ],
      },
      {
        number: 'Module 4',
        title: 'Stacks, Queues & Monotonic Sequences',
        topics: [
          'Stack Mechanics & Parentheses Validation Algorithms',
          'Monotonic Stack: Next Greater Element & Histogram Area',
          'Queue Implementation using Ring Buffers & Two Stacks',
          'Monotonic Deque: Sliding Window Maximum',
        ],
      },
      {
        number: 'Module 5',
        title: 'Trees, Binary Search Trees & Traversals',
        topics: [
          'Recursive DFS Traversals: Inorder, Preorder, Postorder',
          'Iterative Traversals using Explicit Call Stacks',
          'Breadth-First Search (BFS) & Level-Order Construction',
          'BST Operations: Search, Insertion, Deletion & LCA',
        ],
      },
      {
        number: 'Module 6',
        title: 'Heaps, Priority Queues & Tries',
        topics: [
          'Binary Heap Implementation & Heapify Operations',
          'Top-K Elements, Median from Data Stream & K-Way Merge',
          'Trie Prefix Trees: Insertion, Search & Prefix Matching',
          'Word Search II & Maximum XOR using Binary Tries',
        ],
      },
      {
        number: 'Module 7',
        title: 'Graphs, Traversals & Shortest Paths',
        topics: [
          'Adjacency Matrix vs Adjacency List Representations',
          'BFS & DFS on Undirected, Directed & Bipartite Graphs',
          'Topological Sort & Kahn Algorithm for Task Scheduling',
          'Dijkstra Algorithm for Shortest Path in Weighted Graphs',
        ],
      },
      {
        number: 'Module 8',
        title: 'Dynamic Programming & Memoization',
        topics: [
          'Overlapping Subproblems & Optimal Substructure',
          '1D DP: Fibonacci, Climbing Stairs & House Robber',
          '2D DP: Longest Common Subsequence & 0/1 Knapsack',
          'Interval & Grid DP: Unique Paths & Coin Change Variations',
        ],
      },
      {
        number: 'Module 9',
        title: 'System Design Basics & Mock Interview Defense',
        topics: [
          'Client-Server Architecture, Caching & CDNs',
          'SQL vs NoSQL Databases & Horizontal Sharding',
          'Rate Limiting & Message Queues (Kafka / RabbitMQ)',
          'FAANG-Style 45-Minute Live Technical Coding Defense',
        ],
      },
    ],
  },

  'mobile-app': {
    slug: 'mobile-app',
    title: 'Mobile Application Engineering',
    subtitle: 'Build native-performance iOS and Android applications with React Native, Flutter, and device hardware APIs.',
    description: 'Learn modern cross-platform mobile development. Master React Native and Flutter, native device sensors, hardware camera APIs, secure local databases, push notifications, and App Store / Google Play release management.',
    videoHours: '20+ hours on demand video',
    enrollments: '9,800+',
    reviewers: '240+',
    viewers: '27,000+',
    ratingText: '9,800+ Students Enrolled',
    whatYoullLearn: [
      'Build responsive mobile UI using Flexbox and platform-adaptive components.',
      'Integrate hardware sensors: Camera, GPS Geolocation, and Biometrics.',
      'Manage global state with Redux Toolkit and perform background sync.',
      'Implement real-time features with WebSockets and Push Notifications.',
      'Secure tokens and user data using Keychain and Encrypted SharedPreferences.',
      'Build, sign, and publish production binaries to Apple App Store and Google Play.',
    ],
    highlights: [
      { title: 'Interactive Mobile Previews', description: 'Test on live iOS and Android emulators during live classes.' },
      { title: 'App Store Veterans', description: 'Learn the exact guidelines required to pass Apple & Google reviews.' },
      { title: 'Hardware Integration Focus', description: 'Hands-on practice with cameras, Bluetooth, and biometric sensors.' },
      { title: 'Portfolio Applications', description: 'Publish 2 real production applications directly to the app stores.' },
    ],
    modules: [
      {
        number: 'Module 1',
        title: 'Mobile Core Architecture & Setup',
        topics: [
          'Mobile Native Bridge vs Fabric / New Architecture',
          'Setting up Expo, Android Studio & Xcode Emulators',
          'Core Components: View, Text, Image, ScrollView & FlatList',
          'Responsive Flexbox Layouts for Varied Aspect Ratios',
        ],
      },
      {
        number: 'Module 2',
        title: 'Navigation & Gesture Handling',
        topics: [
          'Stack, Tab & Drawer Navigators with React Navigation',
          'Deep Linking & Universal Link Configuration',
          'Gesture Responders: Swipes, Pinches & Pan Responders',
          'Smooth Screen Transitions with Reanimated 3',
        ],
      },
      {
        number: 'Module 3',
        title: 'Hardware Sensors & Device APIs',
        topics: [
          'Camera APIs: Capture Photos, Videos & QR Barcodes',
          'GPS Location Tracking & Background Geofencing',
          'Biometric Authentication: FaceID & Fingerprint',
          'Audio Recording, Playback & Sound Waves',
        ],
      },
      {
        number: 'Module 4',
        title: 'Offline Storage & Database Sync',
        topics: [
          'AsyncStorage, MMKV Ultra-Fast Key-Value Storage',
          'SQLite Relational Storage on Device',
          'WatermelonDB for High-Performance Offline Sync',
          'Network Connectivity Listeners & Retry Queues',
        ],
      },
      {
        number: 'Module 5',
        title: 'Real-Time Data & Push Notifications',
        topics: [
          'Firebase Cloud Messaging (FCM) & Apple APNs Setup',
          'Handling Foreground, Background & Killed Notification States',
          'WebSocket Real-Time Chat & Activity Indicators',
          'Background Fetch & Scheduled Local Notifications',
        ],
      },
      {
        number: 'Module 6',
        title: 'Payment Integration & In-App Purchases',
        topics: [
          'Stripe Mobile SDK Integration for Credit Cards & Apple Pay',
          'Google Play Billing & StoreKit In-App Purchases',
          'Subscription Management & Webhook Verification',
          'Security Hardening: SSL Pinning & Anti-Tampering',
        ],
      },
      {
        number: 'Module 7',
        title: 'Performance Profiling & Memory Optimization',
        topics: [
          'Optimizing FlatList Virtualization & Render Chunks',
          'Detecting JavaScript vs Native Thread Bottlenecks',
          'Image Caching & Memory Leak Detection with Flipper',
          'Reducing Binary Bundle Footprint with ProGuard',
        ],
      },
      {
        number: 'Module 8',
        title: 'App Store & Google Play Publishing',
        topics: [
          'Configuring EAS Build & Fastlane Pipelines',
          'Apple Developer Program, Certificates & Provisioning Profiles',
          'Google Play Console App Signing & Play Feature Delivery',
          'Final Capstone Mobile Application App Store Review Pass',
        ],
      },
    ],
  },

  'cybersecurity': {
    slug: 'cybersecurity',
    title: 'Cybersecurity & Ethical Defense',
    subtitle: 'Learn ethical hacking, penetration testing, network defense, cryptography, and modern SOC operations.',
    description: 'Protect modern enterprise systems from adversaries. Master network reconnaissance with Wireshark and Nmap, web application exploitation with OWASP Top 10, penetration testing methodology, cryptography, and incident remediation.',
    videoHours: '22+ hours on demand video',
    enrollments: '10,500+',
    reviewers: '260+',
    viewers: '29,000+',
    ratingText: '10,000+ Students Enrolled',
    whatYoullLearn: [
      'Master network traffic analysis, packet inspection, and active port reconnaissance.',
      'Exploit and defend against OWASP Top 10 web application vulnerabilities.',
      'Perform hands-on black-box and white-box penetration testing with Burp Suite.',
      'Implement cryptographic primitives: AES, RSA, digital certificates, and hashing.',
      'Design zero-trust architectures, secure IAM policies, and cloud firewalls.',
      'Investigate security incidents, hunt threats, and analyze logs using SIEM tools.',
    ],
    highlights: [
      { title: 'Virtual Cyber Range Labs', description: 'Practice in legal, sandboxed capture-the-flag (CTF) environments.' },
      { title: 'Certified Ethical Hackers', description: 'Mentors holding CEH, OSCP, and CISSP industry credentials.' },
      { title: 'Hands-on Penetration Tests', description: 'Step-by-step methodologies on realistic corporate targets.' },
      { title: 'Security Clearance Guidance', description: 'Career prep for SOC analyst, pentester, and cloud security roles.' },
    ],
    modules: [
      {
        number: 'Module 1',
        title: 'Networking Architecture & Reconnaissance',
        topics: [
          'OSI Model & TCP 3-Way Handshake Deep Dive',
          'Packet Sniffing & Traffic Analysis using Wireshark',
          'Network Scanning, OS Fingerprinting & Nmap Scripts',
          'OSINT: Subdomain Enumeration & Threat Surface Discovery',
        ],
      },
      {
        number: 'Module 2',
        title: 'Linux & Windows Endpoint Security',
        topics: [
          'Linux Kernel Security, SUID Binaries & Privilege Escalation',
          'Windows Access Control Lists (ACLs) & Active Directory Basics',
          'Endpoint Detection & Response (EDR) Architecture',
          'Firewall Configuration, iptables & UFW Rulesets',
        ],
      },
      {
        number: 'Module 3',
        title: 'Web Application Security: OWASP Top 10',
        topics: [
          'SQL Injection: Union-Based, Blind & Error-Based Exploits',
          'Cross-Site Scripting (XSS): Stored, Reflected & DOM-Based',
          'Cross-Site Request Forgery (CSRF) & SameSite Cookie Defense',
          'Server-Side Request Forgery (SSRF) & Insecure Deserialization',
        ],
      },
      {
        number: 'Module 4',
        title: 'Burp Suite & Professional Pentesting',
        topics: [
          'Intercepting Proxy, Target Scope & Site Map Spidering',
          'Burp Repeater, Intruder Attacks & Payloads Automation',
          'Bypassing Client-Side Controls & WAF Evading Techniques',
          'Writing Executive Penetration Testing Audit Reports',
        ],
      },
      {
        number: 'Module 5',
        title: 'Applied Cryptography & PKI',
        topics: [
          'Symmetric Encryption (AES-256-GCM) & Cipher Block Modes',
          'Asymmetric Encryption (RSA, Elliptic Curve Cryptography)',
          'Hashing, Salts, Pepper & Password Hashing (Argon2 / Bcrypt)',
          'Public Key Infrastructure (PKI), TLS Handshake & Certificates',
        ],
      },
      {
        number: 'Module 6',
        title: 'Identity, Access & Zero-Trust Architecture',
        topics: [
          'OAuth 2.0 & OpenID Connect (OIDC) Threat Vectors',
          'Multi-Factor Authentication (TOTP, WebAuthn, FIDO2)',
          'Principle of Least Privilege (PoLP) & Role-Based Access Control',
          'Zero-Trust Network Access (ZTNA) & Software-Defined Perimeters',
        ],
      },
      {
        number: 'Module 7',
        title: 'SOC Operations & SIEM Telemetry',
        topics: [
          'Security Information & Event Management (Splunk / Elastic)',
          'Ingesting Syslog, Web Server Logs & CloudTrail Events',
          'Writing Detection Rules, Correlation Searches & Alerting',
          'MITRE ATT&CK Framework Mapping & Threat Hunting',
        ],
      },
      {
        number: 'Module 8',
        title: 'Incident Response & Digital Forensics',
        topics: [
          'Incident Response Lifecycle: Preparation to Post-Incident',
          'Memory Forensics with Volatility Framework',
          'Disk Imaging, Timeline Analysis & Anti-Forensics Detection',
          'Ransomware Defense, Backup Validation & Recovery Drills',
        ],
      },
      {
        number: 'Module 9',
        title: 'Enterprise Cyber Defense Capstone',
        topics: [
          'Simulated Corporate Network Attack & Penetration Exercise',
          'Remediation Implementation & Defense Re-testing',
          'Executive Security Posture Briefing to Faculty Board',
          'Accredited Cybersecurity Defense Certificate Issuance',
        ],
      },
    ],
  },
};
