const { google } = require("googleapis");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");
const pool = require("../config/db");
const AppError = require("../utils/AppError");
const { validateScheduleConflicts } = require("./conflictService");

function requireOAuthConfig() {
  const required = [
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REDIRECT_URI",
  ];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new AppError(
      `Google OAuth is not configured. Missing: ${missing.join(", ")}`,
      503
    );
  }
}

function createOAuthClient() {
  requireOAuthConfig();
  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
  if (process.env.GOOGLE_REFRESH_TOKEN) {
    client.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
  }
  return client;
}

function getAuthorizationUrl() {
  const client = createOAuthClient();
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/gmail.send"],
  });
}

async function exchangeAuthorizationCode(code) {
  const client = createOAuthClient();
  const { tokens } = await client.getToken(code);
  if (!tokens.refresh_token) {
    throw new AppError(
      "Google did not return a refresh token. Revoke prior access and authorize again.",
      400
    );
  }
  return tokens;
}

function formatDate(value) {
  const [year, month, day] = String(value).split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function formatTime(value) {
  const [hour, minute] = String(value).slice(0, 5).split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

async function generateSchedulePdf(schedule) {
  const document = await PDFDocument.create();
  const pageWidth = 841.89;
  const pageHeight = 595.28;
  const page = document.addPage([pageWidth, pageHeight]);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const margin = 24;
  const columnWidths = [26, 155, 300, 105];
  columnWidths.push(
    pageWidth - (margin * 2) - columnWidths.reduce((total, width) => total + width, 0)
  );
  const headers = ["", "NAME OF RESEARCHERS", "CAPSTONE PROJECT TITLE", "TIME", "PANEL"];
  const headerHeight = 28;
  const headerSize = 8.5;
  const bodySize = 9.5;
  const lineHeight = 13;
  const padding = 6;

  function wrapLines(value, font, size, maxWidth) {
    const paragraphs = String(value || "-").split(/\r?\n/);
    const lines = [];
    paragraphs.forEach((paragraph) => {
      const words = paragraph.trim().split(/\s+/).filter(Boolean);
      if (!words.length) {
        lines.push("");
        return;
      }

      let line = "";
      words.forEach((word) => {
        const candidate = line ? `${line} ${word}` : word;
        if (line && font.widthOfTextAtSize(candidate, size) > maxWidth) {
          lines.push(line);
          line = word;
        } else {
          line = candidate;
        }
      });
      if (line) lines.push(line);
    });
    return lines;
  }

  function drawCell(x, top, width, height, fill) {
    page.drawRectangle({
      x,
      y: top - height,
      width,
      height,
      color: fill,
      borderColor: rgb(0, 0, 0),
      borderWidth: 0.6,
    });
  }

  function drawCellText(lines, x, top, width, height, options = {}) {
    const font = options.bold ? bold : regular;
    const size = options.size || bodySize;
    const textLineHeight = options.lineHeight || lineHeight;
    const blockHeight = lines.length * textLineHeight;
    let y = top - ((height - blockHeight) / 2) - size;

    lines.forEach((line) => {
      const textWidth = font.widthOfTextAtSize(line, size);
      const textX = options.align === "center"
        ? x + ((width - textWidth) / 2)
        : x + padding;
      page.drawText(line, {
        x: textX,
        y,
        size,
        font,
        color: rgb(0, 0, 0),
      });
      y -= textLineHeight;
    });
  }

  const timeRange = `${formatTime(schedule.startTime)
    .replace(" ", "").toLowerCase()} - ${formatTime(schedule.endTime)
    .replace(" ", "").toLowerCase()}`;
  const cellValues = [
    String(schedule.id || 1),
    (schedule.members || []).map((member) => member.fullName).join("\n"),
    schedule.projectTitle || schedule.scheduleTitle || "-",
    timeRange,
    (schedule.panelists || []).map((panelist) => panelist.name).join("\n"),
  ];
  const bodyLines = cellValues.map((value, index) =>
    wrapLines(value, regular, bodySize, columnWidths[index] - padding * 2)
  );
  const rowHeight = Math.max(
    48,
    Math.max(...bodyLines.map((lines) => lines.length)) * lineHeight + padding * 2
  );

  page.drawText(
    `Defense date: ${formatDate(schedule.defenseDate)}    Room: ${schedule.roomName}`,
    {
      x: margin,
      y: pageHeight - 25,
      size: 9,
      font: regular,
      color: rgb(0.2, 0.2, 0.2),
    }
  );

  let x = margin;
  const tableTop = pageHeight - 42;
  headers.forEach((header, index) => {
    const width = columnWidths[index];
    drawCell(x, tableTop, width, headerHeight, rgb(0.9, 0.9, 0.9));
    if (header) {
      drawCellText(
        [header],
        x,
        tableTop,
        width,
        headerHeight,
        { bold: true, size: headerSize, lineHeight: headerHeight, align: "center" }
      );
    }
    x += width;
  });

  x = margin;
  const rowTop = tableTop - headerHeight;
  bodyLines.forEach((lines, index) => {
    const width = columnWidths[index];
    drawCell(x, rowTop, width, rowHeight, rgb(1, 1, 1));
    drawCellText(lines, x, rowTop, width, rowHeight, {
      align: index === 0 || index === 3 || index === 2 ? "center" : "left",
    });
    x += width;
  });

  return Buffer.from(await document.save());
}

function buildInvitationText(schedule) {
  const memberLines = schedule.members
    .map((member) => `- ${member.fullName} (${member.email})`)
    .join("\n");
  const panelistLines = schedule.panelists
    .map((panelist) => `- ${panelist.name} (${panelist.email})`)
    .join("\n");
  return [
    "Capstone Defense Schedule Invitation",
    "",
    `Group: ${schedule.groupName}`,
    "Student members:",
    memberLines,
    "",
    "Panelists:",
    panelistLines,
    "",
    `Defense date: ${formatDate(schedule.defenseDate)}`,
    `Time: ${formatTime(schedule.startTime)} - ${formatTime(schedule.endTime)}`,
    `Room: ${schedule.roomName}`,
    `Remarks: ${schedule.description || "None"}`,
  ].join("\n");
}

function buildMimeMessage(schedule, pdfBuffer, recipients) {
  const boundary = `capstone-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const subject = "Capstone Defense Schedule Invitation";
  const body = buildInvitationText(schedule);
  const message = [
    `To: ${recipients.join(", ")}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: 7bit",
    "",
    body,
    "",
    `--${boundary}`,
    'Content-Type: application/pdf; name="capstone-defense-schedule.pdf"',
    "Content-Transfer-Encoding: base64",
    'Content-Disposition: attachment; filename="capstone-defense-schedule.pdf"',
    "",
    pdfBuffer.toString("base64"),
    `--${boundary}--`,
  ].join("\r\n");
  return Buffer.from(message).toString("base64url");
}

async function getScheduleForInvitation(scheduleId) {
  const result = await pool.query(
    `SELECT
       ds.id,
       ds.group_id AS "groupId",
       sg.group_name AS "groupName",
       sg.project_title AS "projectTitle",
       ds.schedule_title AS "scheduleTitle",
       ds.description,
       r.id AS "roomId",
       TO_CHAR(ds.defense_date, 'YYYY-MM-DD') AS "defenseDate",
       TO_CHAR(ds.start_time, 'HH24:MI') AS "startTime",
       TO_CHAR(ds.end_time, 'HH24:MI') AS "endTime",
       r.room_name AS "roomName",
       ds.status,
       COALESCE(
         JSONB_AGG(
           DISTINCT JSONB_BUILD_OBJECT(
             'fullName', cl.full_name,
             'email', cl.email
           )
         ) FILTER (WHERE cl.id IS NOT NULL),
         '[]'::jsonb
       ) AS members,
       COALESCE(
         (
           SELECT JSONB_AGG(
             JSONB_BUILD_OBJECT(
               'id', p.id,
               'name', u.full_name,
               'email', u.email
             )
           )
           FROM schedule_panelists sp
           JOIN panelists p ON p.id = sp.panelist_id
           JOIN users u ON u.id = p.user_id
           WHERE sp.schedule_id = ds.id
         ),
         '[]'::jsonb
       ) AS panelists
     FROM defense_schedules ds
     JOIN student_groups sg ON sg.id = ds.group_id
     JOIN rooms r ON r.id = ds.room_id
     LEFT JOIN group_members gm ON gm.group_id = sg.id
     LEFT JOIN class_list cl ON cl.id = gm.student_id
     WHERE ds.id = $1
     GROUP BY ds.id, sg.group_name, sg.project_title, r.id, r.room_name`,
    [scheduleId]
  );

  if (!result.rows.length) {
    throw new AppError("Defense schedule not found.", 404);
  }

  return result.rows[0];
}

async function sendInvitations(scheduleId) {
  const schedule = await getScheduleForInvitation(scheduleId);
  if (schedule.status === "cancelled") {
    throw new AppError("Cancelled schedules cannot be published.", 400);
  }

  await validateScheduleConflicts({
    studentGroupId: Number(schedule.groupId),
    scheduleTitle: schedule.scheduleTitle || schedule.projectTitle,
    description: schedule.description || "",
    defenseDate: schedule.defenseDate,
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    roomId: Number(schedule.roomId),
    panelistIds: schedule.panelists.map((panelist) => panelist.id),
  }, scheduleId);

  const recipients = new Map();
  schedule.members.forEach((member) => {
    recipients.set(member.email.toLowerCase(), {
      email: member.email,
      type: "student",
    });
  });
  schedule.panelists.forEach((panelist) => {
    if (!recipients.has(panelist.email.toLowerCase())) {
      recipients.set(panelist.email.toLowerCase(), {
        email: panelist.email,
        type: "panelist",
      });
    }
  });

  if (!recipients.size) {
    throw new AppError("No invitation recipients are assigned.", 400);
  }

  const successful = await pool.query(
    `SELECT LOWER(recipient_email) AS email
     FROM schedule_email_logs
     WHERE schedule_id = $1 AND status = 'sent'`,
    [scheduleId]
  );
  const successfulEmails = new Set(successful.rows.map((row) => row.email));
  const pendingRecipients = [...recipients.values()].filter(
    (recipient) => !successfulEmails.has(recipient.email.toLowerCase())
  );

  if (!pendingRecipients.length) {
    await pool.query(
      `UPDATE defense_schedules SET status = 'published', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [scheduleId]
    );
    return { status: "published", sent: 0, failed: 0, recipients: recipients.size };
  }

  const client = createOAuthClient();
  if (!process.env.GOOGLE_REFRESH_TOKEN) {
    throw new AppError(
      "Google refresh token is not configured. Complete OAuth authorization first.",
      503
    );
  }
  const gmail = google.gmail({ version: "v1", auth: client });
  const pdf = await generateSchedulePdf(schedule);
  let sentCount = 0;
  let failedCount = 0;
  for (const recipient of pendingRecipients) {
    try {
      const raw = buildMimeMessage(schedule, pdf, [recipient.email]);
      const response = await gmail.users.messages.send({
        userId: "me",
        requestBody: { raw },
      });
      await pool.query(
        `INSERT INTO schedule_email_logs
           (schedule_id, recipient_email, recipient_type, status, attempt_count,
            message_id, sent_at)
         VALUES ($1, $2, $3, 'sent', 1, $4, CURRENT_TIMESTAMP)
         ON CONFLICT (schedule_id, recipient_email)
         DO UPDATE SET status = 'sent',
                       attempt_count = schedule_email_logs.attempt_count + 1,
                       message_id = EXCLUDED.message_id,
                       error_message = NULL,
                       attempted_at = CURRENT_TIMESTAMP,
                       sent_at = CURRENT_TIMESTAMP,
                       updated_at = CURRENT_TIMESTAMP`,
        [scheduleId, recipient.email, recipient.type, response.data.id]
      );
      sentCount += 1;
    } catch (error) {
      await pool.query(
        `INSERT INTO schedule_email_logs
           (schedule_id, recipient_email, recipient_type, status, attempt_count,
            error_message)
         VALUES ($1, $2, $3, 'failed', 1, $4)
         ON CONFLICT (schedule_id, recipient_email)
         DO UPDATE SET status = 'failed',
                       attempt_count = schedule_email_logs.attempt_count + 1,
                       error_message = EXCLUDED.error_message,
                       attempted_at = CURRENT_TIMESTAMP,
                       updated_at = CURRENT_TIMESTAMP`,
        [scheduleId, recipient.email, recipient.type, error.message]
      );
      failedCount += 1;
    }
  }

  if (failedCount === 0) {
    await pool.query(
      `UPDATE defense_schedules SET status = 'published', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [scheduleId]
    );
  }

  return {
    status: failedCount === 0 ? "published" : "draft",
    sent: sentCount,
    failed: failedCount,
    recipients: recipients.size,
  };
}

async function getEmailLogs(scheduleId) {
  const result = await pool.query(
    `SELECT id, recipient_email AS "recipientEmail",
            recipient_type AS "recipientType", status,
            attempt_count AS "attemptCount",
           message_id AS "messageId",
            error_message AS "errorMessage",
            attempted_at AS "attemptedAt",
            sent_at AS "sentAt"
     FROM schedule_email_logs
     WHERE schedule_id = $1
     ORDER BY attempted_at DESC`,
    [scheduleId]
  );
  return result.rows;
}

module.exports = {
  getAuthorizationUrl,
  exchangeAuthorizationCode,
  generateSchedulePdf,
  buildInvitationText,
  buildMimeMessage,
  sendInvitations,
  getEmailLogs,
};
