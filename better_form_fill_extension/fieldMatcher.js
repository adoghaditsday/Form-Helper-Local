function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function matchFieldValue(context, profile) {
  const c = normalizeText(context);
  const general = profile?.general || {};
  const sensitive = profile?.sensitive || {};
  const jobs = Array.isArray(profile?.jobs) ? profile.jobs : [];

  const contains = (...terms) => terms.some((term) => c.includes(term));

  if (contains('social security', 'ssn', 'social security number')) return sensitive.ssn || '';
  if (contains('taxpayer id', 'tin')) return sensitive.taxpayerId || '';
  if (contains('filing status')) return sensitive.filingStatus || '';
  if (contains('dependents')) return sensitive.dependents || '';
  if (contains('tax information', 'additional tax')) return sensitive.additionalTaxInfo || '';

  if (contains('first name', 'given name', 'forename')) return general.firstName || '';
  if (contains('middle name', 'middle initial')) return general.middleName || '';
  if (contains('last name', 'surname', 'family name')) return general.lastName || '';
  if (contains('full name', 'legal name')) return general.fullName || '';

  if (contains('date of birth', 'birth date', 'birthday', 'dob')) return general.birthday || '';
  if (contains('email', 'e-mail')) return general.email || '';
  if (contains('phone', 'mobile', 'telephone', 'cell')) return general.phone || '';
  if (contains('address line 2', 'apt', 'suite', 'unit')) return general.address2 || '';
  if (contains('address', 'street', 'mailing address', 'residence address')) return general.address1 || '';
  if (contains('city', 'town')) return general.city || '';
  if (contains('state', 'province', 'region')) return general.state || '';
  if (contains('zip', 'postal code', 'postcode')) return general.zip || '';

  const jobIndex = inferJobIndex(c);
  const job = jobs[jobIndex] || jobs[0] || {};

  if (contains('employer name', 'company name', 'employer', 'company')) return job.employerName || '';
  if (contains('employer address', 'work address', 'company address')) return job.employerAddress || '';
  if (contains('employer phone', 'work phone', 'company phone')) return job.employerPhone || '';
  if (contains('position', 'job title', 'work position', 'title')) return job.position || '';
  if (contains('start date', 'date started', 'from date')) return job.startDate || '';
  if (contains('end date', 'date ended', 'to date')) return job.endDate || '';
  if (contains('reason for leaving', 'reason left')) return job.reasonForLeaving || '';

  if (contains('name')) return general.fullName || '';

  return '';
}

function inferJobIndex(context) {
  if (/(job|employer|work)\s*3|third\s+(job|employer)/.test(context)) return 2;
  if (/(job|employer|work)\s*2|second\s+(job|employer)/.test(context)) return 1;
  return 0;
}
