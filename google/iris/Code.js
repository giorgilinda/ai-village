// Runs in the owner's Google account, not in this repo's build. It only reads, and sends Iris what they need.

const MAX_CHARACTERS = 65536;
const SENSITIVE = /code|codice|password|otp|pin\b|verif|reset|accesso|sign.?in|log.?in|security|sicurezza/i;

/** Run daily by a time trigger. */
function sendToIris() {
  send({ date: new Date().toISOString(), emails: readEmails(), events: readEvents() });
}

/** For testing the path to Iris without real mail. */
function sendSample() {
  send({
    date: new Date().toISOString(),
    sample: true,
    emails: [{ from: 'Example <example@example.com>', subject: 'Test bill', snippet: 'Made-up data.' }],
    events: [{ calendar: 'Test', title: 'Made-up event', start: new Date().toISOString() }],
  });
}

/** Tries to write, and fails if Google lets it. */
function proveReadOnly() {
  const attempts = {
    'create a draft': function () {
      const message = 'Subject: Iris test\r\n\r\nThis draft should not exist.';
      Gmail.Users.Drafts.create({ message: { raw: Utilities.base64EncodeWebSafe(message) } }, 'me');
    },
    'create an event': function () {
      const day = { date: new Date().toISOString().slice(0, 10) };
      Calendar.Events.insert({ summary: 'Iris test', start: day, end: day }, 'primary');
    },
  };
  Object.keys(attempts).forEach(function (name) {
    try {
      attempts[name]();
    } catch (error) {
      console.log('Refused to ' + name + ': ' + error.message);
      return;
    }
    throw new Error('NOT read-only: could ' + name);
  });
}

function readEmails() {
  const query = 'in:inbox newer_than:2d -category:promotions -category:social';
  const found = Gmail.Users.Messages.list('me', { q: query, maxResults: 100 }).messages || [];
  return found.map(function (item) {
    const message = Gmail.Users.Messages.get('me', item.id, { format: 'metadata', metadataHeaders: ['From', 'Subject'] });
    const headers = {};
    message.payload.headers.forEach(function (header) {
      headers[header.name] = header.value;
    });
    return withoutSecrets(headers.From || '', headers.Subject || '', message.snippet || '');
  });
}

/** Today's events in every calendar the account can see, without descriptions or guests. */
function readEvents() {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setDate(to.getDate() + 1);
  const window = { timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: true, orderBy: 'startTime' };
  return (Calendar.CalendarList.list().items || []).flatMap(function (calendar) {
    return (Calendar.Events.list(calendar.id, window).items || []).map(function (event) {
      return {
        calendar: calendar.summary,
        title: withoutLinks(event.summary || ''),
        start: event.start.dateTime || event.start.date,
      };
    });
  });
}

function withoutLinks(text) {
  return text.replace(/(https?:\/\/|www\.)\S+/gi, '[link]');
}

/** A best effort: links always go, and mail about access loses its snippet and numbers. */
function withoutSecrets(from, subject, snippet) {
  if (!SENSITIVE.test(subject + ' ' + snippet)) {
    return { from: from, subject: withoutLinks(subject), snippet: withoutLinks(snippet) };
  }
  return { from: from, subject: withoutLinks(subject).replace(/\d[\d -]{2,}\d/g, '[number]'), snippet: '' };
}

/**
 * Iris can push to their own repo, and what is there shapes the next run. Nothing should ever
 * change in it, so anything but the approved commit stops the mail from leaving.
 */
function checkIrisRepo(properties) {
  const url = 'https://api.github.com/repos/' + properties.getProperty('IRIS_REPO') + '/commits?per_page=1';
  const response = UrlFetchApp.fetch(url, {
    headers: { Authorization: 'Bearer ' + properties.getProperty('GITHUB_TOKEN') },
    muteHttpExceptions: true,
  });
  if (response.getResponseCode() !== 200) {
    throw new Error('Nothing sent: the iris repo could not be checked: ' + response.getResponseCode());
  }
  if (JSON.parse(response.getContentText())[0].sha !== properties.getProperty('IRIS_COMMIT')) {
    throw new Error('Nothing sent: the iris repo has changed. Look before approving its new commit.');
  }
}

function send(digest) {
  let omitted = 0;
  let text = JSON.stringify(digest);
  while (text.length > MAX_CHARACTERS && digest.emails.length > 0) {
    digest.emails.pop();
    omitted += 1;
    digest.omittedEmails = omitted;
    text = JSON.stringify(digest);
  }
  const properties = PropertiesService.getScriptProperties();
  checkIrisRepo(properties);
  const response = UrlFetchApp.fetch(properties.getProperty('TRIGGER_URL'), {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + properties.getProperty('TRIGGER_TOKEN'),
      'anthropic-version': '2023-06-01',
      'anthropic-beta': 'experimental-cc-routine-2026-04-01',
    },
    payload: JSON.stringify({ text: text }),
    muteHttpExceptions: true,
  });
  if (response.getResponseCode() !== 200) throw new Error('Iris could not be started: ' + response.getResponseCode());
}
