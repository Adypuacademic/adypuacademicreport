(function () {
  const SCHOOL_ALIASES = {
    'school of engineering': 'eng', 'soe': 'eng', 'school of enginering': 'eng',
    'school of management': 'mgmt', 'som': 'mgmt', 'school of managment': 'mgmt', 'school of mangement': 'mgmt',
    'bba': 'mgmt', // August's Admission MIS labels the SOM subtotal "BBA"
    'school of law': 'law', 'sol': 'law',
    'school of design': 'design', 'sod': 'design',
    'school of science': 'science', 'sos': 'science',
    'school of architecture': 'arch',
    'school of hospitality and hotel management': 'hosp',
    'school of hospitality': 'hosp', 'sohm': 'hosp',
    'school of liberal arts': 'lib', 'sola': 'lib',
    'school of film and media': 'film', 'school of film & media': 'film', 'sofm': 'film',
    'phd': 'PHD',
    'total': 'TOTAL'
  };

  // Placement rows can carry a batch suffix ("School of Engineering-2027 batch") or name
  // several schools ("School of Engineering, School of Mangement"); credit the first one.
  function normalizeSchool(raw) {
    if (raw === null || raw === undefined) return null;
    const key = String(raw).split(',')[0].trim().replace(/[-\s]*\d{4}\s*batch$/i, '').trim().toLowerCase();
    if (!key) return null;
    return SCHOOL_ALIASES[key] || null;
  }

  function formatCellDate(val) {
    if (val instanceof Date) return val.toISOString().slice(0, 10);
    return val ? String(val) : 'NA';
  }

  function detailStr(val) {
    return (val === null || val === undefined || val === '') ? 'NA' : String(val);
  }

  // Faculty-instructed override: Target 2558 holds the university total at 4009 (PhD row
  // carries no Target, so it is excluded from both sums). July onward takes Achieved straight
  // from the sheet (July's program rows sum exactly, no undercount to patch).
  // Fields left out fall through to the raw figure. Update/remove per faculty guidance.
  const ADMISSIONS_OVERRIDE = {
    June: { eng: { Target: 2558, Achieved: 775 } },
    July: { eng: { Target: 2558 } },
    August: { eng: { Target: 2558 } },
    September: { eng: { Target: 2558 } },
    October: { eng: { Target: 2558 } },
    November: { eng: { Target: 2558 } }
  };

  // Each month adds three columns (Month Admission / Cumulative / Balance) to the sheet.
  // September's workbook was not extended past August, so it reads August's cumulative.
  // October's workbook adds one block after August's, so October reads that latest cumulative.
  // November's adds the October block (Month Admission / Cumulative / Balance at 19-21).
  const CUMULATIVE_COL = { June: 8, July: 11, August: 14, September: 14, October: 17, November: 20 };

  // Partners adds one "<Month> Month Admission" column per month, May sitting at index 4.
  // October's Partners sheet has no October column yet, so October reads September's.
  // November's sheet adds the October column at index 9.
  const PARTNERS_COL = { June: 5, July: 6, August: 7, September: 8, October: 8, November: 9 };

  function transformAdmissions(sheetRows, overrides, cumulativeCol) {
    const out = [];
    sheetRows.forEach(row => {
      const school = row[0];
      const intake = row[2];
      const target = row[3];
      const cumulative = row[cumulativeCol];
      if (school === null || school === undefined || String(school).trim() === '') return;
      if (target === null || target === undefined || String(target).trim() === '') return;
      const schoolId = normalizeSchool(school);
      if (!schoolId || schoolId === 'TOTAL') return;
      const override = (overrides || {})[schoolId] || {};
      out.push({
        SchoolId: schoolId,
        Activity: 'Admissions',
        Target: override.Target !== undefined ? override.Target : (target !== '' ? target : intake),
        Achieved: override.Achieved !== undefined ? override.Achieved : (cumulative || 0),
        DetailName: 'NA', DetailInfo: 'NA', DetailMeta: 'NA', DetailDate: 'NA'
      });
    });
    return out;
  }

  function transformPartners(sheetRows, achievedCol) {
    const out = [];
    let lastSchool = null, lastPartner = null;
    sheetRows.slice(1).forEach(row => {
      const school = row[0], partner = row[1], program = row[2];
      if (school !== null && school !== undefined && String(school).trim() !== '') lastSchool = school;
      if (partner !== null && partner !== undefined && String(partner).trim() !== '') lastPartner = partner;
      if (!program || /total/i.test(String(program))) return;
      const schoolId = normalizeSchool(lastSchool);
      if (!schoolId || schoolId === 'TOTAL') return;
      out.push({
        SchoolId: schoolId,
        Activity: 'Partners Admission MIS',
        Target: row[3] || 0,
        Achieved: row[achievedCol] || 0,
        DetailName: detailStr(lastPartner),
        DetailInfo: detailStr(program),
        DetailMeta: 'NA', DetailDate: 'NA'
      });
    });
    return out;
  }

  function transformPlacements(sheetRows) {
    const out = [];
    sheetRows.slice(1).forEach(row => {
      const schoolId = normalizeSchool(row[0]);
      if (!schoolId || schoolId === 'TOTAL') return;
      out.push({
        SchoolId: schoolId,
        Activity: 'Placements',
        Target: row[1] || 0,
        Achieved: 1,
        DetailName: detailStr(row[6]),
        DetailInfo: detailStr(row[3]),
        DetailMeta: detailStr(row[5]),
        DetailDate: 'NA'
      });
    });
    return out;
  }

  function transformStudentAchievement(sheetRows) {
    const out = [];
    sheetRows.slice(1).forEach(row => {
      const school = row[0], studentName = row[1];
      if (!studentName || String(studentName).trim() === '') return;
      const schoolId = normalizeSchool(school);
      if (!schoolId || schoolId === 'TOTAL') return;
      out.push({
        SchoolId: schoolId,
        Activity: 'Student Achievement',
        Target: 0,
        Achieved: 1,
        DetailName: detailStr(studentName),
        DetailInfo: detailStr(row[4]),
        DetailMeta: detailStr(row[5]),
        DetailDate: formatCellDate(row[6]),
        DetailProgram: detailStr(row[2]),
        DetailType: detailStr(row[3]),
        DetailImpact: detailStr(row[7])
      });
    });
    return out;
  }

  function transformFacultyAchievement(sheetRows, links) {
    const out = [];
    sheetRows.slice(1).forEach((row, i) => {
      const school = row[0], facultyName = row[1];
      if (!facultyName || String(facultyName).trim() === '') return;
      const schoolId = normalizeSchool(school);
      if (!schoolId || schoolId === 'TOTAL') return;
      out.push({
        SchoolId: schoolId,
        Activity: 'Faculty Achievement',
        Target: 0,
        Achieved: 1,
        DetailName: detailStr(facultyName),
        DetailInfo: detailStr(row[2]),
        DetailMeta: detailStr(row[6]),
        DetailDate: formatCellDate(row[5]),
        DetailTitle: detailStr(row[3]),
        DetailOrg: detailStr(row[4]),
        DetailLinks: (links && links[i + 1]) || []
      });
    });
    return out;
  }

  // University rows carry no School column. HomeSchool places one on a school page:
  // first a school named in the designation ("Dean SoE (Core)", "School of Law"), then
  // the person's school in the faculty sheet; anyone else (Registrar, unlisted staff)
  // stays university-wide. SchoolId stays 'exec' so university totals are unchanged.
  const PERSON_KEY = n => String(n || '').toLowerCase().replace(/\b(dr|prof|mr|mrs|ms)\b\.?/g, '').replace(/[^a-z]/g, '');
  function schoolInText(text) {
    const t = String(text || '').toLowerCase();
    const keys = Object.keys(SCHOOL_ALIASES).filter(k => !['phd', 'total', 'bba'].includes(k))
      .sort((a, b) => b.length - a.length);
    const hit = keys.find(k => new RegExp('\\b' + k.replace(/[&]/g, '\\&') + '\\b').test(t));
    return hit ? SCHOOL_ALIASES[hit] : null;
  }

  function transformUniversityAchievement(sheetRows, facultyRows) {
    const facultySchool = {};
    (facultyRows || []).slice(1).forEach(r => {
      const id = normalizeSchool(r[0]);
      if (r[1] && id && id !== 'TOTAL') facultySchool[PERSON_KEY(r[1])] = id;
    });
    const out = [];
    sheetRows.slice(1).forEach(row => {
      const name = row[0];
      if (!name || String(name).trim() === '') return;
      out.push({
        HomeSchool: schoolInText(row[1]) || facultySchool[PERSON_KEY(name)] || null,
        SchoolId: 'exec',
        Activity: 'University Achievement',
        Target: 0,
        Achieved: 1,
        DetailName: detailStr(name),
        DetailInfo: detailStr(row[2]),
        DetailMeta: detailStr(row[3]),
        DetailDate: formatCellDate(row[5]),
        DetailDesignation: detailStr(row[1]),
        DetailOutcome: detailStr(row[4])
      });
    });
    return out;
  }

  function transformExaminationMIS(sheetRows) {
    const out = [];
    let totalAppeared = 0, totalPassed = 0;
    sheetRows.slice(1).forEach(row => {
      const school = row[0], appeared = row[3], resultPct = row[4];
      if (!school || appeared === null || appeared === undefined || isNaN(Number(appeared))) return;
      const schoolId = normalizeSchool(school);
      if (!schoolId || schoolId === 'TOTAL') return;
      const appearedNum = Number(appeared);
      out.push({
        SchoolId: schoolId,
        Activity: 'Examinations',
        Target: appearedNum,
        Achieved: appearedNum,
        DetailName: 'NA', DetailInfo: 'NA', DetailMeta: 'NA', DetailDate: 'NA'
      });
      totalAppeared += appearedNum;
      if (resultPct !== null && resultPct !== undefined && !isNaN(Number(resultPct))) {
        totalPassed += appearedNum * (Number(resultPct) / 100);
      }
    });
    totalPassed = Math.round(totalPassed * 10) / 10;
    out.push({ SchoolId: 'exec', Activity: 'Exam Appeared', Target: totalAppeared, Achieved: totalAppeared, DetailName: 'NA', DetailInfo: 'NA', DetailMeta: 'NA', DetailDate: 'NA' });
    out.push({ SchoolId: 'exec', Activity: 'Exam Passed', Target: totalPassed, Achieved: totalPassed, DetailName: 'NA', DetailInfo: 'NA', DetailMeta: 'NA', DetailDate: 'NA' });
    return out;
  }

  // month selects the admissions override and which month's column to read in the Admission
  // and Partners sheets; every other sheet is cumulative already, so its layout is identical month to month.
  // Web links per row of a sheet, indexed like sheet_to_json's header:1 rows: cell
  // hyperlinks first, then any URL typed into the cell text. Duplicates dropped.
  function sheetLinks(ws) {
    const links = [];
    if (!ws || !ws['!ref']) return links;
    const start = XLSX.utils.decode_range(ws['!ref']).s.r;
    Object.keys(ws).forEach(addr => {
      if (addr[0] === '!') return;
      const cell = ws[addr], r = XLSX.utils.decode_cell(addr).r - start;
      const found = [];
      if (cell.l && cell.l.Target && /^https?:/i.test(cell.l.Target)) found.push(cell.l.Target);
      (String(cell.v == null ? '' : cell.v).match(/https?:\/\/[^\s,;"')]+/gi) || []).forEach(u => found.push(u.replace(/[.\]]+$/, '')));
      found.forEach(u => {
        links[r] = links[r] || [];
        if (!links[r].includes(u)) links[r].push(u);
      });
    });
    return links;
  }

  function buildMonthData(workbook, month) {
    const sheet = name => XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1, raw: true });
    return [].concat(
      transformAdmissions(sheet('ADYPU Admission MIS'), ADMISSIONS_OVERRIDE[month], CUMULATIVE_COL[month]),
      transformPartners(sheet('Partners Admission MIS'), PARTNERS_COL[month]),
      transformPlacements(sheet('Placement Internship')),
      transformStudentAchievement(sheet('Student Achievement & Activitie')),
      transformFacultyAchievement(sheet('Faculty Achievement & Activitie'), sheetLinks(workbook.Sheets['Faculty Achievement & Activitie'])),
      transformUniversityAchievement(sheet('University Acheivement and Acti'), sheet('Faculty Achievement & Activitie')),
      transformExaminationMIS(sheet('Examination MIS'))
    );
  }

  window.JuneAdapter = {
    normalizeSchool, transformAdmissions, transformPartners, transformPlacements,
    transformStudentAchievement, transformFacultyAchievement, transformUniversityAchievement,
    transformExaminationMIS, buildMonthData
  };
})();
