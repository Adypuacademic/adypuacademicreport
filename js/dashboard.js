  // ==========================================
  // SIDEBAR & VIEW NAVIGATION
  // ==========================================
  function switchView(viewId) {
    document.querySelectorAll('.tab-content').forEach(view => view.style.display = 'none');
    const activeView = document.getElementById(viewId);
    if (activeView) activeView.style.display = 'block';
    
    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
    const targetId = 'nav-' + (viewId === 'home-view' ? 'home' : viewId);
    const activeLink = document.getElementById(targetId);
    if(activeLink) activeLink.classList.add('active');
    
    if(viewId === 'home-view') {
        setTimeout(() => {
            updateCarousel();
            updateCarousel2();
        }, 50);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  
  // ==========================================
  // MASTER DASHBOARD DATA ENGINE
  // ==========================================

  let activePieChart = null;
  let globalRawData = [];
  let currentMonthData = [];
  let monthData = { May: [], June: [], July: [], August: [], September: [], October: [], November: [] };
  let activeMonth = 'November';
  // Months still loading (filled by data-loader.js); switchMonth and Compare wait on these
  const monthLoads = {};

  Chart.register(ChartDataLabels);
  // ------------------------------------------
  // MONTH SWITCHING LOGIC
  // ------------------------------------------
  function switchMonth(month) {
    document.querySelectorAll('.month-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.month === month);
    });
    activeMonth = month;
    // Still loading in the background: draw it once its data arrives, unless the
    // viewer has moved to another month by then
    if (!(monthData[month] || []).length && monthLoads[month]) {
      document.body.classList.add('month-loading');
      monthLoads[month].then(() => { if (activeMonth === month) switchMonth(month); });
      return;
    }
    document.body.classList.remove('month-loading');
    if ((monthData[month] || []).length > 0) {
      globalRawData = monthData[month];
    } else {
      // fallback: use whatever data is available
      const loaded = Object.keys(monthData).find(m => monthData[m].length > 0);
      if (loaded) globalRawData = monthData[loaded];
    }
    // Update comparison dropdowns to reflect current selection (but keep placeholder option)
    // Only set if they have values selected
    if (document.getElementById('compareMonth1').value === '') {
      // Don't auto-set, keep as is
    }
    renderDashboard(globalRawData);
    updateSchoolTiles(globalRawData);

    // Update Result text based on month
    updateResultText(month);
    renderMeetings(month);
    renderMonthlyActivity(month);
    renderTopGallery(month);
    renderBottomGallery(month);
  }

  // ------------------------------------------
  // STATUTORY & ACADEMIC MEETINGS (per month)
  // ------------------------------------------
  const MEETINGS_DOC = 'https://drive.google.com/file/d/1a8i54F4Tz3M_XX8dpmYmdANlu9NMGj9K/preview';
  const MEETINGS = {
    May: [
      { name: 'Board of Studies (BoS)', date: '24/04/2026', doc: MEETINGS_DOC },
      { name: 'Academic Council', date: '25/05/2026', doc: MEETINGS_DOC },
      { name: 'Meeting with Knowledge Partner(s)', date: '25/05/2026', doc: MEETINGS_DOC },
      { name: 'IQAC Meeting for NAAC/NBA Accreditation', date: '24/06/2026', doc: MEETINGS_DOC },
      { name: 'Budget Planning', date: '24/06/2026', doc: MEETINGS_DOC },
      { name: 'Centre of Excellence (CoE) Planning', date: '25/06/2026', doc: MEETINGS_DOC }
    ],
    July: [
      { name: 'Board of Examinations Meeting (BOE)', date: '15/07/2026', doc: 'assets/documents/boe-meeting-notice-agenda.pdf' }
    ]
  };
  MEETINGS.June = MEETINGS.May;

  const docCards = items => (items || []).map(m => `
      <div class="kpi clickable" onclick="openDocModal('${m.name.replace(/'/g, "\\'")}', '${m.doc}')">
        <h3>${m.name}</h3>
        ${m.date ? `<div class="value">${m.date}</div>` : ''}
      </div>`).join('');

  function renderMeetings(month) {
    const grid = document.getElementById('meetings-grid');
    if (!grid) return;
    grid.innerHTML = docCards(MEETINGS[month]);
    grid.closest('.section').style.display = MEETINGS[month] ? '' : 'none';
  }

  // ------------------------------------------
  // MONTHLY ACTIVITY (per section, per month): same card as meetings; a section
  // hides for months without an entry.
  // ------------------------------------------
  const OCT_NEWSLETTER = 'assets/documents/adypu-newsletter-october-2026.pdf';
  const NOV_NEWSLETTER = 'assets/documents/adypu-newsletter-november-2026.pdf';
  const MONTHLY_ACTIVITY = {
    'activities-section': {
      August: [
        { name: 'ADYPU Newsletter', doc: 'assets/documents/adypu-newsletter-august-2026.pdf' },
        { name: 'Induction Program Report', doc: 'assets/documents/first-year-induction-report-aug-2026.pdf' }
      ],
      October: [
        { name: 'ADYPU Newsletter', doc: OCT_NEWSLETTER }
      ],
      November: [
        { name: 'ADYPU Newsletter', doc: NOV_NEWSLETTER },
        { name: 'Loknetri Inauguration: Felicitation and Chairman\'s Area', doc: 'assets/documents/loknetri-inauguration-felicitation-nov-2026.pdf' }
      ]
    }
  };

  function renderMonthlyActivity(month) {
    Object.entries(MONTHLY_ACTIVITY).forEach(([id, byMonth]) => {
      const section = document.getElementById(id);
      if (!section) return;
      section.querySelector('.meetings-grid').innerHTML = docCards(byMonth[month]);
      section.style.display = byMonth[month] ? '' : 'none';
    });
  }

  // ------------------------------------------
  // MONTH-SPECIFIC CARD DOCUMENTS
  // A month that ships a compiled PDF for one of these cards opens it; any card
  // without one keeps the old behaviour (logging engine for achievements, the
  // Drive portfolio for the incubator).
  // ------------------------------------------
  const MONTH_DOCS = {
    August: {
      'Student Achievement': 'assets/documents/student-achievements-aug-2026.pdf',
      'Faculty Achievement': 'assets/documents/faculty-achievements-aug-2026.pdf',
      'Incubator': 'assets/documents/incubator-activity-aug-2026.pdf'
    },
    October: {
      'Student Achievement': 'assets/documents/student-corner-oct-2026.pdf',
      'Incubator': 'assets/documents/incubator-activity-oct-2026.pdf'
    },
    November: {
      'Student Achievement': 'assets/documents/student-corner-nov-2026.pdf',
      'Faculty Achievement': 'assets/documents/research-milestones-nov-2026.pdf'
    }
  };
  const monthDoc = card => (MONTH_DOCS[activeMonth] || {})[card];

  function openAchievementCard(activity, title) {
    if (monthDoc(activity)) openDocModal(title, monthDoc(activity));
    else openCombinedModal('achieved', activity);
  }

  function openIncubatorCard() {
    openDocModal('ADYPU Incubator Portfolio', monthDoc('Incubator')
      || 'https://drive.google.com/file/d/1RaXdR6tHVa1GmDYaKD0GTraoJXHcRB1z/preview');
  }

  // ------------------------------------------
  // TOP HIGHLIGHTS GALLERY (per month)
  // Slides carry a `doc` only when they open a document viewer; without one the
  // image itself is opened full-size. `portrait: true` letterboxes a slide whose
  // aspect ratio the 240px cover box would crop badly. `page` notes the newsletter page in
  // the caption and opens the newsletter there. Add a month by adding a key here.
  // ------------------------------------------
  const TOP_GALLERY = {
    May: [
      { src: 'assets/images/{5C6CE9FC-5251-46A4-9607-085D23687C3A}.jpg', title: 'Times Higher Education (THE) Sustainability Rankings 2026', date: 'June 2026', doc: 'https://drive.google.com/file/d/1N8A-u1FG0NPe5FyYlccTQfebUkq8SFWU/preview' },
      { src: 'assets/images/igauge certificate.jpeg', title: 'IGAUGE Certificate', date: 'June 2026' },
      { src: 'assets/images/igauge ranking.jpeg', title: 'IGAUGE Ranking', date: 'June 2026' },
      { src: 'assets/images/Lokmat edu fair.jpeg', title: 'Lokmat Education fair and Health Expo', date: 'June 2026' }
    ],
    July: [
      { src: 'assets/images/gallery-aug-2026.jpeg', title: 'Pune Education Conclave 2026', date: 'August 2026' },
      { src: 'assets/images/web-tech-bootcamp-july-2026.jpeg', title: 'Web Technology Bootcamp Workshop', date: 'July 2026' },
      { src: 'assets/images/hack4humanity-winner.jpeg', title: '1st Prize — Hack4Humanity Hackathon', date: 'AI for Societal Good Track' }
    ],
    // Cropped from the August newsletter; its photos are only ~350px wide, so slides open the newsletter instead
    August: [
      { src: 'assets/images/loknetri-launch-aug-2026.jpeg', title: 'Launch of School of Governance & Public Policy and Loknetri Training Program', date: '3 August 2026', doc: 'assets/documents/adypu-newsletter-august-2026.pdf' },
      { src: 'assets/images/deeksharambh-2026.jpeg', title: 'Deeksharambh 2026: School of Engineering Induction', date: '4 to 6 August 2026', doc: 'assets/documents/adypu-newsletter-august-2026.pdf' },
      { src: 'assets/images/khelo-india-dialogue-aug-2026.jpeg', title: 'National Sports Day: Khelo India Dialogue', date: '27 August 2026', doc: 'assets/documents/adypu-newsletter-august-2026.pdf' },
      { src: 'assets/images/fe-induction-aug-2026-1.jpeg', title: 'FE Induction Prog Photo', date: 'August 2026' },
      { src: 'assets/images/fe-induction-aug-2026-2.jpeg', title: 'FE Induction Prog Photo', date: 'August 2026' },
      { src: 'assets/images/fe-induction-aug-2026-3.jpeg', title: 'FE Induction Prog Photo', date: 'August 2026' },
      { src: 'assets/images/khelo-india-sports-day-aug-2026.jpeg', title: 'National Sports Day: Khelo India Dialogue', date: 'August 2026', portrait: true }
    ],
    September: [
      { src: 'assets/images/icicis-2026-sep-2026-1.jpg', title: 'ICICIS 2026 Conference', date: '10–11 September 2026' },
      { src: 'assets/images/icicis-2026-sep-2026-2.jpg', title: 'ICICIS 2026 Conference', date: '10–11 September 2026' },
      { src: 'assets/images/innovation-week-sep-2026.jpg', title: 'Innovation Week 2026', date: '21–25 September 2026', portrait: true },
      { src: 'assets/images/ieee-medha-hackathon-sep-2026.jpg', title: 'IEEE MEDHA 2026 Hackathon', date: '22–23 September 2026' },
      { src: 'assets/images/copyrights-filed-sep-2026.webp', title: '200+ Copyrights Filed in a Single Day', date: '24 September 2026', portrait: true }
    ],
    // First seven are photos and press clippings sent by the office (Dr. Ajeenkya D Y Patil
    // first); the newsletter crops are small photos, so those slides open the newsletter
    October: [
      { src: 'assets/images/ajeenkya-patil-gandhi-tribute-oct-2026.jpg', title: 'Dr. Ajeenkya D Y Patil Pays Tribute at Yerawada Central Prison', date: '22 October 2026' },
      { src: 'assets/images/dy-patil-memorial-yerawada-oct-2026.jpg', title: 'A Living Memorial to Padmashri Dr. D. Y. Patil: Bhoomi Poojan at Yerawada Prison', date: 'Press coverage, October 2026', portrait: true },
      { src: 'assets/images/law-35-guest-lectures-record-oct-2026.jpg', title: 'ADYPU Sets a World Record with 35 Guest Lectures in a Single Day', date: 'Press coverage, International Day of Non-Violence', portrait: true },
      { src: 'assets/images/aacsb-membership-ceremony-oct-2026.jpg', title: 'School of Management Joins AACSB International', date: 'AACSB Membership Ceremony, October 2026' },
      { src: 'assets/images/aacsb-membership-news-oct-2026.jpg', title: 'ADYPU School of Management Joins AACSB International as Member', date: 'Press coverage, October 2026', portrait: true },
      { src: 'assets/images/cipu-roundtable-banner-oct-2026.jpg', title: 'ADYPU Hosts the CIPU National Industry-Academia Leadership Roundtable', date: '23 October 2026, Pune', portrait: true },
      { src: 'assets/images/cipu-roundtable-felicitation-oct-2026.jpg', title: 'Felicitation at the National Industry-Academia Leadership Roundtable', date: '23 October 2026, Pune', portrait: true },
      { src: 'assets/images/sudhakar-shinde-els-speaker-oct-2026.jpeg', title: 'Registrar Dr. Sudhakar Shinde: Speaker at the Education Leadership Symposium', date: '30 October 2026, The Orchid Hotel, Pune', portrait: true },
      { src: 'assets/images/sudhakar-shinde-els-certificate-oct-2026.jpeg', title: 'Dr. Sudhakar Shinde Receives a Certificate of Appreciation', date: 'Education Leadership Symposium, 30 October 2026', portrait: true },
      { src: 'assets/images/industry-academia-roundtable-oct-2026.jpeg', title: 'National Industry-Academia Leadership Roundtable with CIPU', date: '23 October 2026', doc: OCT_NEWSLETTER, page: 9 },
      { src: 'assets/images/pro-bono-impact-day-oct-2026.jpeg', title: 'Pro-Bono Impact Day: 35 Guest Lectures in a Single Day (World Record)', date: 'International Day of Non-Violence', doc: OCT_NEWSLETTER, page: 11 },
      { src: 'assets/images/ipmun-pune-oct-2026.jpeg', title: 'IPMUN Pune 2.0 Model United Nations', date: '3 to 4 October 2026', doc: OCT_NEWSLETTER, page: 13 },
      { src: 'assets/images/impetus-2026-oct-2026.jpeg', title: 'Impetus 2026: 12 Sports, about 1,000 Students', date: '13 to 14 October 2026', doc: OCT_NEWSLETTER, page: 21 },
      { src: 'assets/images/indian-kart-racing-oct-2026.jpeg', title: 'Indian Kart Racing 2026: Endurance Runner-Up, Rs 95,000 Prize Money', date: '13 October 2026', doc: OCT_NEWSLETTER, page: 17 },
      { src: 'assets/images/yerawada-bhoomi-poojan-oct-2026.jpeg', title: 'Bhoomi Poojan for the Prison Industry Sales Centre, Yerawada Jail', date: '22 October 2026', doc: OCT_NEWSLETTER, page: 11 },
      { src: 'assets/images/pitch-room-oct-2026.jpeg', title: 'The Pitch Room at ADYPU Incubator', date: '26 October 2026', doc: OCT_NEWSLETTER, page: 20 }
    ],
    // Office photos first (Loknetri inauguration, 21 November, opens the felicitation sheet), then
    // Ajeenkya sir's LinkedIn photos, the live-music photo and video and the main university events;
    // the other newsletter events are in the bottom gallery
    November: [
      { src: 'assets/images/loknetri-ajeenkya-patil-rakesh-jain-nov-2026.jpg', title: 'Dr. Ajeenkya D Y Patil and Dr. Rakesh Kumar Jain at the Loknetri Inauguration', date: '21 November 2026', doc: 'assets/documents/loknetri-inauguration-felicitation-nov-2026.pdf' },
      { src: 'assets/images/exeter-christine-hughes-rakesh-jain-nov-2026.jpg', title: 'Dr. Christine Parkin Hughes, University of Exeter, with Dr. Rakesh Kumar Jain', date: 'November 2026' },
      { src: 'assets/images/loknetri-cohort-chief-minister-nov-2026.jpg', title: 'Loknetri Cohort with Chief Minister Shri Devendra Fadnavis', date: 'November 2026' },
      { src: 'assets/images/loknetri-inauguration-felicitation-nov-2026.jpg', title: 'Loknetri Inauguration: Felicitation on Stage', date: '21 November 2026', doc: 'assets/documents/loknetri-inauguration-felicitation-nov-2026.pdf' },
      { src: 'assets/images/ajeenkya-patil-ham-radio-club-nov-2026.jpg', title: 'Dr. Ajeenkya D Y Patil Visits the ADYPU Ham Radio Club', date: 'November 2026' },
      { src: 'assets/images/ajeenkya-patil-loknetri-cohort-nov-2026.jpg', title: 'Dr. Ajeenkya D Y Patil with the First Loknetri Women\'s Leadership Cohort', date: 'November 2026' },
      { src: 'assets/images/live-music-soe-dec-2026.jpg', title: 'Live Music Jam Outside the School of Engineering', date: '11 December 2026' },
      { src: 'assets/images/live-music-soe-dec-2026-poster.jpg', video: 'assets/images/live-music-soe-dec-2026.mp4', title: 'Live Music Jam Outside the School of Engineering (Video)', date: '11 December 2026' },
      { src: 'assets/images/viksit-bharat-samvidhan-diwas-nov-2026.jpg', title: 'Viksit Bharat Yuva Samvad: Samvidhan Diwas Edition', date: '26 November 2026', doc: NOV_NEWSLETTER, page: 14 },
      { src: 'assets/images/constitution-day-nov-2026.jpg', title: 'Constitution Day Celebration', date: '26 November 2026', doc: NOV_NEWSLETTER, page: 10 },
      { src: 'assets/images/blood-donation-camp-nov-2026.jpg', title: 'NSS Blood Donation Camp: 415 Blood Bags Collected', date: '2 November 2026', doc: NOV_NEWSLETTER, page: 22 }
    ]
  };
  TOP_GALLERY.June = TOP_GALLERY.May;

  // ------------------------------------------
  // UNIVERSITY ACHIEVEMENTS GALLERY (per month)
  // Same slide shape as TOP_GALLERY. May/June/July keep the slides this gallery
  // carried when it was static markup; August shows only its own photos.
  // ------------------------------------------
  const HIGHLIGHTS_DOC = 'https://docs.google.com/document/d/1-wVDe2bv5ZndwJuU3_M87LaVDpSxAIFJ/preview';
  const LOKMAT_DOC = 'https://drive.google.com/file/d/1N8A-u1FG0NPe5FyYlccTQfebUkq8SFWU/preview';
  const BOTTOM_GALLERY = {
    May: [
      { src: 'assets/images/autocad-training.jpg', title: 'Auto CAD Hands-on Training Program', date: 'May 2026', doc: HIGHLIGHTS_DOC },
      { src: 'assets/images/research-publication.jpg', title: 'Research Publication on AI & Cloud Platforms', date: 'May 2026', doc: HIGHLIGHTS_DOC },
      { src: 'assets/images/{34702617-3571-4261-8D41-660014D23FF3}.png', title: 'Dr. Ranjit Kumar\u2019s IEEE Leadership', date: 'Regional Recognition', doc: HIGHLIGHTS_DOC },
      { src: 'assets/images/{0566F7C1-CC42-4648-8145-1B0B623020B8}.jpg', title: 'International Recognition in IEEE Region 10', date: 'April 30, 2026', doc: HIGHLIGHTS_DOC },
      { src: 'assets/images/{5E3DAA53-98C1-42F6-9E66-78CD1CAE7943}.jpg', title: 'Ajeenkya Karandak Tournament', date: 'Sports Achievement', doc: HIGHLIGHTS_DOC },
      { src: 'assets/images/{06C24A80-A093-4E1A-BE6B-060EDF0563F0}.jpg', title: 'MIT \u2013 ADT Cricket Tournament', date: '1st Place Victory', doc: HIGHLIGHTS_DOC },
      { src: 'assets/images/{EDC1C369-397F-42E2-AB8A-B25A32567BA3}.jpg', title: 'Gaming Event with Redbull', date: 'Under25adypu Event', doc: HIGHLIGHTS_DOC },
      { src: 'assets/images/{5598FC8B-1C75-4715-AB2B-C6FF68CA737D}.jpg', title: 'Under25adypu Nominated for "Best Club of the Batch"', date: 'National Recognition', doc: HIGHLIGHTS_DOC },
      { src: 'assets/images/{1FD70957-4943-4122-BA1A-90A54182C1AD}.jpg', title: 'Best Paper Award at ICRAEST 2026', date: 'Academic Excellence', doc: HIGHLIGHTS_DOC },
      { src: 'assets/images/health_expo_1.jpeg', title: 'Lokmat Education fair and Health Expo', date: 'June 2026', doc: LOKMAT_DOC },
      { src: 'assets/images/health_expo_2.jpeg', title: 'Lokmat Education fair and Health Expo', date: 'June 2026', doc: LOKMAT_DOC },
      { src: 'assets/images/ieeextreme-ambassador.jpeg', title: 'IEEEXtreme 20.0 Student Ambassador', date: 'Global Programming Competition', portrait: true },
      { src: 'assets/images/ieee-yp-funding-grant.jpeg', title: 'IEEE Young Professionals Activity Funding', date: 'AI-Guided Robotics Research Grant', portrait: true }
    ],
    // Newsletter crops: wide and short, so they letterbox instead of cropping to a band
    August: [
      { src: 'assets/images/loknetri-launch-gallery-aug-2026.jpeg', title: 'Launch of School of Governance & Public Policy and Loknetri Training Program', date: 'August 2026', portrait: true },
      { src: 'assets/images/art-of-living-triveni-ashram-aug-2026.jpeg', title: 'Visit to Art of Living Triveni Ashram', date: 'August 2026', portrait: true },
      { src: 'assets/images/industrial-visit-aug-2026.jpeg', title: 'Industrial Visit', date: 'August 2026', portrait: true },
      { src: 'assets/images/global-career-seminar-aug-2026.jpeg', title: 'Seminar on Global Career Opportunities', date: 'August 2026', portrait: true },
      { src: 'assets/images/hack4humanity-aug-2026.jpeg', title: 'Hack4Humanity', date: 'August 2026', portrait: true },
      { src: 'assets/images/nasha-mukti-poster-making-aug-2026.jpeg', title: 'Nasha Mukti Poster Making', date: 'August 2026', portrait: true }
    ],
    September: [
      { src: 'assets/images/ranjit-kumar-ieee-yp-chair-sep-2026.jpg', title: 'Dr. Ranjit Kumar: IEEE YP Chair and EMBS Vice Chair', date: 'IEEE Maharashtra Section', portrait: true },
      { src: 'assets/images/google-guidix-agentic-ai-conclave-sep-2026.jpg', title: 'Dr. Atul Kathole at the Google & Guidix.ai Conclave', date: 'Agentic AI and the University of 2030' },
      { src: 'assets/images/ieee-myosa-javitron-r10-hta-sep-2026.webp', title: 'IEEE MYOSA Funds, Team Javitron and R10 HTA Project Lead', date: 'September 2026', portrait: true },
      { src: 'assets/images/atul-kathole-top1000-scholar-sep-2026.jpg', title: 'Dr. Atul Kathole: World Rank #33, Top1000 Scholar 2026', date: 'Currency Recognition and Detection', portrait: true }
    ],
    October: [
      { src: 'assets/images/vishal-shirsath-icoicet-oct-2026.jpeg', title: 'Dr. Vishal Shirsath: Paper at ICoICET 2026', date: '1 October 2026', doc: OCT_NEWSLETTER, page: 15 },
      { src: 'assets/images/susanta-das-publications-oct-2026.jpeg', title: 'Dr. Susanta Das: Book Chapters with CRC Press and IGI Global', date: 'October 2026', portrait: true, doc: OCT_NEWSLETTER, page: 16 },
      { src: 'assets/images/amol-kasture-we-premier-authors-oct-2026.jpeg', title: 'Dr. Amol B. Kasture: Executive Membership, WE Premier Authors Club', date: '10 October 2026', doc: OCT_NEWSLETTER, page: 22 }
    ],
    November: [
      { src: 'assets/images/multani-maritime-book-nov-2026.jpg', title: 'Sukhvinder Kaur Multani: Book on Maritime Security and Geopolitics in Southeast Asia', date: 'Emerald Publishing, November 2026', portrait: true, doc: NOV_NEWSLETTER, page: 16 },
      { src: 'assets/images/sedani-robotic-systems-book-nov-2026.jpg', title: 'Dr. C. M. Sedani: Book on Intelligent Robotic Systems for Security and Defence', date: 'Chyren Publication, November 2026', doc: NOV_NEWSLETTER, page: 19 },
      { src: 'assets/images/sos-quantum-book-chapter-nov-2026.jpg', title: 'School of Science Faculty: Book Chapter with IGI Global', date: 'November 2026', portrait: true, doc: NOV_NEWSLETTER, page: 17 },
      { src: 'assets/images/soe-scie-q2-paper-nov-2026.jpg', title: 'School of Engineering: Paper in an SCIE-Indexed Q2 Journal', date: '16 November 2026', portrait: true, doc: NOV_NEWSLETTER, page: 19 },
      { src: 'assets/images/design-unfold-nov-2026.jpg', title: 'Design Unfold: Creativity Meets Entrepreneurship', date: '3 November 2026', doc: NOV_NEWSLETTER, page: 13 },
      { src: 'assets/images/law-yerawada-prison-visit-nov-2026.jpg', title: 'School of Law Visit to Yerawada Central Prison', date: '27 November 2026', doc: NOV_NEWSLETTER, page: 14 },
      { src: 'assets/images/highway-planning-session-nov-2026.jpg', title: 'Session on Highway Planning, Design and Construction', date: '23 to 24 November 2026', doc: NOV_NEWSLETTER, page: 12 },
      { src: 'assets/images/icn-goa-super-show-nov-2026.jpg', title: 'Pranay Mankar: 3rd Place at the ICN Goa Super-show', date: '30 October to 1 November 2026', portrait: true, doc: NOV_NEWSLETTER, page: 25 },
      { src: 'assets/images/west-zone-chess-nov-2026.jpg', title: 'West Zone Inter-University Chess (Men), Apex University, Jaipur', date: '24 to 28 November 2026', doc: NOV_NEWSLETTER, page: 25 },
      { src: 'assets/images/west-zone-kabaddi-nov-2026.jpg', title: 'West Zone Inter-University Kabaddi (Men), Sagar', date: '13 to 18 November 2026', doc: NOV_NEWSLETTER, page: 24 },
      { src: 'assets/images/project-aadhaar-diwali-nov-2026.jpg', title: 'NSS Project Aadhaar: Diwali at Matruchaya Balakashram', date: '5 November 2026', doc: NOV_NEWSLETTER, page: 22 },
      { src: 'assets/images/creative-design-workshop-nov-2026.jpg', title: 'Character Design Workshop for iDoodle Education', date: '22 November 2026', doc: NOV_NEWSLETTER, page: 9 }
    ]
  };
  BOTTOM_GALLERY.June = BOTTOM_GALLERY.May;
  BOTTOM_GALLERY.July = BOTTOM_GALLERY.May;

  // Titles carry quotes and ampersands, so escape for the JS string first, then for
  // the HTML attribute that string sits inside.
  const attrEsc = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const jsEsc = v => attrEsc(String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'"));

  function renderGallery(trackId, slides, reset) {
    const track = document.getElementById(trackId);
    if (!track) return;
    // A month without photos yet hides its gallery, like meetings do
    track.closest('.section').style.display = (slides || []).length ? '' : 'none';
    track.innerHTML = (slides || []).map(g => {
      // A slide with `video` shows its poster with a play badge and plays in the viewer
      const open = g.video
        ? `openVideoModal('${jsEsc(g.title)}', '${jsEsc(g.video)}')`
        : g.doc
          ? `openDocModal('${jsEsc(g.title)}', '${jsEsc(g.doc + (g.page ? '#page=' + g.page : ''))}')`
          : `openImageModal(this.querySelector('img'))`;
      return `
      <div class="carousel-slide">
        <div class="slide-content" onclick="${open}">
          <img decoding="async" class="${g.portrait ? 'portrait' : ''}" src="${attrEsc(g.src)}" alt="${attrEsc(g.title)}" onerror="this.src='https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=500&amp;q=80';">
          ${g.video ? '<span class="play-badge" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>' : ''}
          <div class="carousel-caption"><h4>${g.title}</h4><p>${g.date}${g.page ? ` · Newsletter, p. ${g.page}` : ''}</p></div>
        </div>
      </div>`;
    }).join('');
    // Slide count changed, so the offset and the dot strip both have to be rebuilt
    if (typeof reset === 'function') reset();
  }

  function renderTopGallery(month) {
    renderGallery('carouselTrack2', TOP_GALLERY[month], resetCarousel2);
  }

  // September's and October's slides are staff recognitions; November's mixes staff work and events
  const BOTTOM_GALLERY_TITLE = { September: 'Staff Achievements Gallery', October: 'Staff Achievements Gallery', November: 'Staff Achievements and Campus Highlights' };

  function renderBottomGallery(month) {
    document.getElementById('bottom-gallery-title').textContent = BOTTOM_GALLERY_TITLE[month] || 'University Achievements Gallery';
    renderGallery('carouselTrack', BOTTOM_GALLERY[month], resetCarousel);
  }

  // ------------------------------------------
  // UPDATE RESULT TEXT BASED ON MONTH
  // ------------------------------------------
  // Regular exam result per month; months not listed show 'Declared'. November's
  // regular result is still being processed (the summer exam result stays declared).
  const REGULAR_RESULT = { May: 'In Progress', November: 'In Process' };
  const regularResultText = month => REGULAR_RESULT[month] || 'Declared';

  function updateResultText(month) {
    document.getElementById('main-exam-prog').innerText = regularResultText(month);
  }

  // ------------------------------------------
  // COMPARE MONTHS FEATURE - UPDATED WITH VALIDATION
  // ------------------------------------------
  function compareMonths() {
    const m1 = document.getElementById('compareMonth1').value;
    const m2 = document.getElementById('compareMonth2').value;
    
    // Check if both months are selected
    if (m1 === '' || m2 === '') {
      alert('Please select two different months to compare.');
      return;
    }
    
    if (m1 === m2) {
      alert('Please select two different months to compare.');
      return;
    }

    // Either month still loading in the background: compare once both have arrived
    const pending = [m1, m2].map(m => monthLoads[m]).filter(Boolean);
    if (pending.length) {
      Promise.all(pending).then(compareMonths);
      return;
    }
    
    let data1 = monthData[m1] || [];
    let data2 = monthData[m2] || [];
    if (data1.length === 0 || data2.length === 0) {
      alert('Data for one or both months is not loaded. Please ensure both selected months are available.');
      return;
    }
    // Build comparison display in a modal
    const modal = document.getElementById('combinedModal');
    document.getElementById('modalTitle').innerText = `Comparison: ${m1} vs ${m2}`;
    switchModalTab('detail');
    const tableWrap = document.getElementById('modalTableWrapper');
    tableWrap.style.display = 'block';
    
    // Compute summary per school for each month
    let summary1 = getSchoolSummary(data1);
    let summary2 = getSchoolSummary(data2);
    let allSchools = new Set([...Object.keys(summary1), ...Object.keys(summary2)]);
    let html = `<table class="detail-table"><thead><tr><th>School</th><th>${m1} Target</th><th>${m1} Achieved</th><th>${m1} Gap</th><th>${m1} %</th><th>${m2} Target</th><th>${m2} Achieved</th><th>${m2} Gap</th><th>${m2} %</th></tr></thead><tbody>`;
    let totals1 = {target:0, achieved:0, gap:0};
    let totals2 = {target:0, achieved:0, gap:0};
    allSchools.forEach(school => {
      let s1 = summary1[school] || {target:0, achieved:0, gap:0, percent:'0%'};
      let s2 = summary2[school] || {target:0, achieved:0, gap:0, percent:'0%'};
      totals1.target += s1.target; totals1.achieved += s1.achieved; totals1.gap += s1.gap;
      totals2.target += s2.target; totals2.achieved += s2.achieved; totals2.gap += s2.gap;
      html += `<tr><td><b>${school}</b></td><td>${s1.target}</td><td>${s1.achieved}</td><td>${s1.gap}</td><td>${s1.percent}</td><td>${s2.target}</td><td>${s2.achieved}</td><td>${s2.gap}</td><td>${s2.percent}</td></tr>`;
    });
    let pct1 = totals1.target > 0 ? ((totals1.achieved/totals1.target)*100).toFixed(1)+'%' : '0%';
    let pct2 = totals2.target > 0 ? ((totals2.achieved/totals2.target)*100).toFixed(1)+'%' : '0%';
    html += `<tr class="summary-row"><td>Total</td><td>${totals1.target}</td><td>${totals1.achieved}</td><td>${totals1.gap}</td><td>${pct1}</td><td>${totals2.target}</td><td>${totals2.achieved}</td><td>${totals2.gap}</td><td>${pct2}</td></tr>`;
    html += '</tbody></table>';
    tableWrap.innerHTML = html;
    document.getElementById('modal-content-detail').classList.add('active');
    document.getElementById('modal-content-chart').classList.remove('active');
    document.getElementById('btn-tab-detail').classList.add('active');
    document.getElementById('btn-tab-chart').classList.remove('active');
    modal.style.display = 'block';
  }

  function getSchoolSummary(data) {
    let summary = {};
    data.forEach(row => {
      if (row.SchoolId && row.SchoolId !== 'exec' && row.Activity === 'Admissions') {
        let name = schoolNameMap[row.SchoolId] || row.SchoolId;
        if (!summary[name]) summary[name] = {target:0, achieved:0, gap:0, percent:'0%'};
        summary[name].target += cleanNum(row.Target);
        summary[name].achieved += cleanNum(row.Achieved);
      }
    });
    Object.keys(summary).forEach(key => {
      let s = summary[key];
      s.gap = Math.max(0, s.target - s.achieved);
      s.percent = s.target > 0 ? ((s.achieved/s.target)*100).toFixed(1)+'%' : '0%';
    });
    return summary;
  }
  function updateSchoolTiles(data) {
    // Update school tiles with aggregated data
    let schoolAgg = {};
    Object.keys(schoolNameMap).forEach(k => schoolAgg[k] = {});

    data.forEach(row => {
      let target = cleanNum(row.Target), achieved = cleanNum(row.Achieved);
      if (row.SchoolId !== "exec" && row.SchoolId) {
          if (!schoolAgg[row.SchoolId]) schoolAgg[row.SchoolId] = {};
          if (!schoolAgg[row.SchoolId][row.Activity]) {
              schoolAgg[row.SchoolId][row.Activity] = { target: 0, achieved: 0 };
          }
          schoolAgg[row.SchoolId][row.Activity].target += target;
          schoolAgg[row.SchoolId][row.Activity].achieved += achieved;
      }
    });

    Object.keys(schoolAgg).forEach(schId => {
        const schoolDiv = document.getElementById(schId);
        if (schoolDiv) {
            const activities = schoolDiv.querySelectorAll('.activity');
            activities.forEach(activityDiv => {
                const actName = activityDiv.querySelector('h4').innerText.trim();
                if (schoolAgg[schId][actName]) {
                    const t = schoolAgg[schId][actName].target;
                    const a = schoolAgg[schId][actName].achieved;
                    const gap = Math.max(0, t - a);
                    const perfPercentage = t === 0 ? 0 : ((a / t) * 100);
                    
                    const metrics = activityDiv.querySelectorAll('.metric strong');
                    if(metrics.length >= 3) { metrics[0].innerText = t; metrics[1].innerText = a; metrics[2].innerText = gap; }
                    const spans = activityDiv.querySelectorAll('div[style*="justify-content:space-between"] span');
                    if(spans.length>1) spans[1].innerText = perfPercentage.toFixed(1) + '%';
                    
                    const progBar = activityDiv.querySelector('.progress span');
                    if(progBar) progBar.style.width = Math.min(perfPercentage, 100) + '%';

                    const bars = activityDiv.querySelectorAll('.mini-chart .bar');
                    if(bars.length >= 3) {
                        const maxVal = Math.max(t, gap);
                        const scale = maxVal === 0 ? 0 : 50 / maxVal; 
                        bars[0].style.height = Math.max((t * scale), 5) + 'px';
                        bars[1].style.height = Math.max((a * scale), 5) + 'px';
                        bars[2].style.height = Math.max((gap * scale), 5) + 'px';
                        bars[2].style.background = gap === 0 ? "#cbd5e1" : "linear-gradient(180deg,#94a3b8,#64748b)";
                    }

                    const statBadge = activityDiv.querySelector('.status');
                    if(statBadge) {
                       if (perfPercentage >= 80) { statBadge.className = 'status low'; statBadge.innerHTML = svgSuccess + 'On Track'; }
                       else if (perfPercentage >= 40) { statBadge.className = 'status medium'; statBadge.innerHTML = svgWarn + 'Monitor'; }
                       else { statBadge.className = 'status high'; statBadge.innerHTML = svgDanger + 'High Risk'; }
                    }
                }
            });
        }
    });
  }

  function updateDashboard(data) {
    let globalTarget = 0, globalAchieved = 0, partnersTarget = 0, partnersAchieved = 0;
    let execPlacementsPl = 0, examAppeared = 0, examPassed = 0;
    let execStu = 0, execFac = 0;
    let totalInternships = 0;

    let placementPackages = [];
    let placementInternships = [];
    let placementCompanies = new Set();
    
    let schoolAgg = {};
    Object.keys(schoolNameMap).forEach(k => schoolAgg[k] = {});

    data.forEach(row => {
      let target = cleanNum(row.Target), achieved = cleanNum(row.Achieved);

      if (row.SchoolId === "exec") {
          if (row.Activity === "Exam Appeared") examAppeared = achieved;
          if (row.Activity === "Exam Passed") examPassed = achieved;
      }
      
      if (row.SchoolId !== "exec" && row.SchoolId) {
          if (!schoolAgg[row.SchoolId]) schoolAgg[row.SchoolId] = {};
          if (!schoolAgg[row.SchoolId][row.Activity]) {
              schoolAgg[row.SchoolId][row.Activity] = { target: 0, achieved: 0 };
          }
          schoolAgg[row.SchoolId][row.Activity].target += target;
          schoolAgg[row.SchoolId][row.Activity].achieved += achieved;

          if (row.Activity === "Placements") {
              if (achieved > 0 && !isNaN(achieved)) execPlacementsPl += 1;
              // Count internships (rows with DetailMeta containing "Internship" or stipend value)
              if (row.DetailMeta && row.DetailMeta.trim() !== "NA" && 
                  (row.DetailMeta.toLowerCase().includes('internship') || 
                   row.DetailMeta.toLowerCase().includes('stipend') ||
                   row.DetailMeta.match(/\d/))) {
                  totalInternships += 1;
              }
              if (row.DetailInfo && row.DetailInfo.trim() !== "NA") {
                  placementPackages.push(row.DetailInfo);
              }
              if (row.DetailMeta && row.DetailMeta.trim() !== "NA" && row.DetailMeta.toLowerCase() !== "internship cum ppo") {
                  placementInternships.push(row.DetailMeta);
              }
              if (row.DetailName && row.DetailName.trim() !== "NA") {
                  placementCompanies.add(row.DetailName.trim());
              }
          }

          if (row.Activity === "Student Achievement") execStu += 1;
          if (row.Activity === "Faculty Achievement") execFac += 1;
      }
    });

    Object.keys(schoolAgg).forEach(schId => {
        if (schoolAgg[schId]["Admissions"]) {
            globalTarget += schoolAgg[schId]["Admissions"].target;
            globalAchieved += schoolAgg[schId]["Admissions"].achieved;
        }
        if (schoolAgg[schId]["Partners Admission MIS"]) {
            partnersTarget += schoolAgg[schId]["Partners Admission MIS"].target;
            partnersAchieved += schoolAgg[schId]["Partners Admission MIS"].achieved;
        }
    });

    // Update school tiles
    updateSchoolTiles(data);

    if (globalTarget > 0) {
      document.getElementById('global-target').innerText = globalTarget; document.getElementById('global-achieved').innerText = globalAchieved;
      document.getElementById('global-gap').innerText = Math.max(0, globalTarget - globalAchieved); document.getElementById('global-perf').innerText = ((globalAchieved / globalTarget) * 100).toFixed(2) + '%';
    }
    if (partnersTarget > 0) {
      document.getElementById('partners-target').innerText = partnersTarget; document.getElementById('partners-achieved').innerText = partnersAchieved;
      document.getElementById('partners-gap').innerText = Math.max(0, partnersTarget - partnersAchieved); document.getElementById('partners-perf').innerText = ((partnersAchieved / partnersTarget) * 100).toFixed(2) + '%';
    }

    document.getElementById('main-place-placed').innerText = execPlacementsPl;
    document.getElementById('main-place-high').innerText = placementPackages.length > 0 ? extractMaxPackage(placementPackages) : "0";
    document.getElementById('main-place-avg').innerText = placementPackages.length > 0 ? calculateAveragePackage(placementPackages) : "0";
    document.getElementById('main-place-intern').innerText = extractMaxStipend(placementInternships);
    document.getElementById('main-place-comp').innerText = placementCompanies.size;
    // Total Internships
    document.getElementById('main-place-internships').innerText = totalInternships;

    let totalExam = examAppeared > 0 ? examAppeared + 150 : 0;
    document.getElementById('main-exam-total').innerText = totalExam; document.getElementById('main-exam-reg').innerText = totalExam > 0 ? totalExam - 25 : 0;
    document.getElementById('main-exam-app').innerText = examAppeared; document.getElementById('main-exam-abs').innerText = (totalExam - 25) - examAppeared;
    // Result text is set by updateResultText() on month switch

  }

  // ------------------------------------------
  // KPI NUMBER FORMATTING
  // updateDashboard writes plain counts; give them Indian digit grouping (1,05,000).
  // ------------------------------------------
  function renderDashboard(data) {
    updateDashboard(data);
    renderSchoolAchievements(data);
    document.querySelectorAll('.kpi .value[id]').forEach(el => {
      const text = el.innerText.trim();
      if (/^-?\d+$/.test(text)) el.innerText = Number(text).toLocaleString('en-IN');
    });
  }

  // ------------------------------------------
  // SCHOOL ACHIEVEMENTS (per school, per selected month)
  // Each school page lists the student, faculty and university achievements in the
  // selected month's report. Dated entries come first, newest on top; the many undated
  // student rows follow in sheet order. Long lists show the first few and expand.
  // ------------------------------------------
  const ACH_PREVIEW = 6;
  const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const htmlEsc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const clean = v => (v === undefined || v === null || /^(na|none|-|)$/i.test(String(v).trim())) ? '' : String(v).trim();

  // Sheet dates arrive as ISO strings, Excel serials (46296) or free text; returns a sortable time or null
  function achievementTime(raw) {
    const s = clean(raw);
    if (/^\d{5}(\.\d+)?$/.test(s) && +s > 40000 && +s < 60000) return Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5;
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return Date.UTC(+iso[1], +iso[2] - 1, +iso[3]);
    return null;
  }
  function achievementDate(raw) {
    const t = achievementTime(raw);
    if (t === null) return /^\d{4}$/.test(clean(raw)) ? '' : clean(raw);
    const d = new Date(t);
    return d.getUTCDate() + ' ' + MONTH_ABBR[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  }

  function achievementItem(r) {
    let what, extra;
    if (r.Activity === 'Faculty Achievement') {
      what = [clean(r.DetailInfo), clean(r.DetailTitle)].filter(Boolean).join(': ');
      extra = clean(r.DetailOrg);
    } else if (r.Activity === 'Student Achievement') {
      what = clean(r.DetailInfo);
      extra = clean(r.DetailMeta);
    } else {
      what = clean(r.DetailInfo);
      extra = clean(r.DetailMeta);
    }
    const date = achievementDate(r.DetailDate);
    const meta = [extra, date].filter(Boolean).map(htmlEsc).join(' · ');
    const n = achShown.push(r) - 1;
    const tags = achievementProof(r).map(p => `<span class="ach-tag">${p.tag}</span>`).join('');
    return `<li class="ach-item" role="button" tabindex="0" onclick="openAchievementDetail(${n})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openAchievementDetail(${n})}"><strong>${htmlEsc(clean(r.DetailName) || '-')}</strong>${what ? ' — ' + htmlEsc(what) : ''}${meta || tags ? `<span class="ach-meta">${meta}${tags}</span>` : ''}</li>`;
  }

  function achievementGroup(title, rows) {
    if (!rows.length) return '';
    const sorted = rows.map((r, i) => ({ r, i, t: achievementTime(r.DetailDate) }))
      .sort((a, b) => (b.t !== null) - (a.t !== null) || (b.t || 0) - (a.t || 0) || a.i - b.i)
      .map(x => x.r);
    const items = sorted.map(achievementItem);
    const more = items.length > ACH_PREVIEW
      ? `<button class="ach-more" onclick="this.parentNode.classList.add('expanded'); this.remove();">Show all ${items.length}</button>`
      : '';
    return `<div class="ach-group${items.length > ACH_PREVIEW ? '' : ' expanded'}">
        <h4>${title} <span class="ach-count">${items.length}</span></h4>
        <ul>${items.join('')}</ul>${more}
      </div>`;
  }

  // ------------------------------------------
  // ACHIEVEMENT DETAIL POPUP
  // Clicking an entry on a school page opens its full sheet record, with whatever
  // backs it up: a photo from the sheet, its publication links, the newsletter page
  // that covers it, and the month's compiled PDF for that category. Photos and
  // newsletter pages are matched on the person and the achievement's own words, so
  // they carry over to every later month's report.
  // ------------------------------------------
  const AUG_NEWSLETTER = 'assets/documents/adypu-newsletter-august-2026.pdf';
  const ACHIEVEMENT_PHOTOS = [
    { who: 'deepajoshi', text: /EPICS Workshop at Alliance/i, src: 'assets/images/ach-epics-alliance-jul-2026.jpg', caption: 'EPICS Workshop, Alliance University, Bengaluru' },
    { who: 'deepajoshi', text: /EPICS Workshop at JSPM/i, src: 'assets/images/ach-epics-jspm-nov-2026.jpg', caption: 'EPICS Workshop, JSPM Rajarshi Shahu College of Engineering, Pune' },
    { who: 'deepajoshi', text: /QS I-GAUGE/i, src: 'assets/images/ach-qs-igauge-diamond-aug-2026.jpg', caption: 'QS I-GAUGE Diamond Rating, National Summit on AI in Indian Education' }
  ];
  const NEWSLETTER_FEATURES = [
    { who: 'debojyotilahari', text: /mathematics in nature/i, doc: AUG_NEWSLETTER, month: 'August', page: 32 },
    { who: 'jyotisinha', text: /journal selection/i, doc: AUG_NEWSLETTER, month: 'August', page: 32 },
    { who: 'ayushigodiya', text: /vibration analysis/i, doc: AUG_NEWSLETTER, month: 'August', page: 24 },
    { who: 'tikshatawamborkar', text: /UTTHAN/i, doc: OCT_NEWSLETTER, month: 'October', page: 15 },
    { who: 'susantadas', text: /Nanochemistry|Integration of AI in Pharmaceutical/i, doc: OCT_NEWSLETTER, month: 'October', page: 16 },
    { who: 'abhilashamane', text: /Pro-Bono/i, doc: OCT_NEWSLETTER, month: 'October', page: 11 },
    { who: 'jyotisinha', text: /Salesforce|Scilab/i, doc: NOV_NEWSLETTER, month: 'November', page: 11 },
    { who: 'priyankakolhe', text: /Scilab/i, doc: NOV_NEWSLETTER, month: 'November', page: 11 },
    { who: 'priyankakolhe', text: /Practical Quantum Computing/i, doc: NOV_NEWSLETTER, month: 'November', page: 12 },
    ...['priyankakolhe', 'krutigharekhan', 'tikshatawamborkar', 'sayalinibe', 'debojyotilahari'].map(who =>
      ({ who, text: /Identify Research Gaps/i, doc: NOV_NEWSLETTER, month: 'November', page: 17 })),
    { who: 'susantadas', text: /Environmental Toxicology of Air Pollution|Toxicity of Metal Nanoparticles|Artificial Intelligence in Agriculture|AI Innovation to Social Value|Blockchain-Integrated Machine Learning|Prevention of Cyber Threat|Public Trust in the Age of Misinf/i, doc: NOV_NEWSLETTER, month: 'November', page: 18 }
  ];
  const ACH_DOC_TITLE = { 'Student Achievement': 'Student Achievements', 'Faculty Achievement': 'Faculty Achievements' };
  const personKey = n => String(n || '').toLowerCase().replace(/\b(dr|prof|mr|mrs|ms|asso|assoc|asst|adv|ar)\b\.?/g, '').replace(/[^a-z]/g, '');
  let achShown = [];

  function achievementProof(r) {
    const who = personKey(r.DetailName);
    const text = [r.DetailInfo, r.DetailTitle, r.DetailOrg, r.DetailMeta, r.DetailOutcome].filter(Boolean).join(' ');
    const proof = [];
    ACHIEVEMENT_PHOTOS.filter(p => p.who === who && p.text.test(text)).forEach(p => proof.push({ tag: 'Photo', photo: p }));
    NEWSLETTER_FEATURES.filter(f => f.who === who && f.text.test(text)).forEach(f => proof.push({ tag: 'Newsletter', feature: f }));
    if ((r.DetailLinks || []).length) proof.push({ tag: 'Link', links: r.DetailLinks });
    return proof;
  }

  function openAchievementDetail(n) {
    const r = achShown[n];
    if (!r) return;
    const school = (schools.find(s => s.id === (r.HomeSchool || r.SchoolId)) || {}).name || '';
    const kind = { 'Student Achievement': 'Student', 'Faculty Achievement': 'Faculty', 'University Achievement': 'University-Level' }[r.Activity] || '';
    const fields = r.Activity === 'Student Achievement'
      ? [['Achievement', r.DetailInfo], ['Program', r.DetailProgram], ['Type', r.DetailType], ['Level', r.DetailMeta], ['Date', achievementDate(r.DetailDate)], ['Impact', r.DetailImpact]]
      : r.Activity === 'Faculty Achievement'
        ? [['Achievement', r.DetailInfo], ['Title', r.DetailTitle], ['Organiser / Publisher', r.DetailOrg], ['Date', achievementDate(r.DetailDate)], ['Status', r.DetailMeta]]
        : [['Designation', r.DetailDesignation], ['Event', r.DetailInfo], ['Role', r.DetailMeta], ['Outcome', r.DetailOutcome], ['Date', achievementDate(r.DetailDate)]];
    const rows = fields.filter(([, v]) => clean(v))
      .map(([k, v]) => `<div class="ach-field"><span>${k}</span><div>${htmlEsc(clean(v))}</div></div>`).join('');

    const proof = achievementProof(r);
    const photos = proof.filter(p => p.photo).map(({ photo }) =>
      `<figure class="ach-photo"><img src="${photo.src}" alt="${htmlEsc(photo.caption)}" onclick="openImageModal(this)"><figcaption>${htmlEsc(photo.caption)}</figcaption></figure>`).join('');
    const actions = [];
    proof.filter(p => p.feature).forEach(({ feature: f }) => actions.push(
      `<button class="ach-action" onclick="openDocModal('ADYPU Newsletter, ${f.month} 2026', '${f.doc}#page=${f.page}')">Read in ${f.month} Newsletter, p. ${f.page}</button>`));
    (r.DetailLinks || []).slice(0, 3).forEach(u => {
      let host = '';
      try { host = new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return; }
      actions.push(`<a class="ach-action" href="${htmlEsc(u)}" target="_blank" rel="noopener">View publication · ${htmlEsc(host)} ↗</a>`);
    });
    const monthPdf = monthDoc(r.Activity);
    if (monthPdf) actions.push(`<button class="ach-action ghost" onclick="openDocModal('${ACH_DOC_TITLE[r.Activity] || r.Activity}, ${activeMonth} 2026', '${monthPdf}')">${activeMonth} ${ACH_DOC_TITLE[r.Activity] || r.Activity} PDF</button>`);

    document.getElementById('achModalBody').innerHTML = `
      <div class="ach-kicker">${htmlEsc(kind)} Achievement${school ? ' · ' + htmlEsc(school) : ''}</div>
      <h2 class="ach-name">${htmlEsc(clean(r.DetailName) || '-')}</h2>
      ${photos}
      <div class="ach-fields">${rows}</div>
      ${actions.length ? `<div class="ach-actions">${actions.join('')}</div>` : ''}`;
    document.getElementById('achModal').style.display = 'block';
  }

  function closeAchievementDetail() { document.getElementById('achModal').style.display = 'none'; }
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    // Close the top-most popup first: the image or document opened from an achievement
    if (document.getElementById('imageModal').style.display === 'block') closeImageModal();
    else if (document.getElementById('docModal').style.display === 'block') closeDocModal();
    else closeAchievementDetail();
  });
  document.getElementById('achModal').addEventListener('click', e => { if (e.target.id === 'achModal') closeAchievementDetail(); });

  function renderSchoolAchievements(data) {
    achShown = [];
    schools.forEach(school => {
      const box = document.getElementById(school.id + '-achievements');
      if (!box) return;
      const mine = (data || []).filter(r =>
        (r.SchoolId === school.id && (r.Activity === 'Student Achievement' || r.Activity === 'Faculty Achievement')) ||
        (r.Activity === 'University Achievement' && r.HomeSchool === school.id));
      const groups =
        achievementGroup('Faculty Achievements', mine.filter(r => r.Activity === 'Faculty Achievement')) +
        achievementGroup('Student Achievements', mine.filter(r => r.Activity === 'Student Achievement')) +
        achievementGroup('University-Level Recognition', mine.filter(r => r.Activity === 'University Achievement'));
      box.innerHTML = `
        <div class="section-title"><span class="dot"></span><h2>Achievements · ${htmlEsc(activeMonth)} 2026 Report</h2></div>
        ${groups || '<p class="ach-empty">No achievements recorded for this school in this month\'s report.</p>'}`;
    });
  }

// Runs after school tiles exist (schools.js) and switchView is defined (above).
switchView("home-view");
