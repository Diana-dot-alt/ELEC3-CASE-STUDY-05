jest.mock("../config/db", () => ({
  query: jest.fn(),
}));

jest.mock("../services/conflictService", () => ({
  validateScheduleConflicts: jest.fn().mockResolvedValue(true),
}));

const mockSend = jest.fn();
const mockGetToken = jest.fn();
const mockGenerateAuthUrl = jest.fn(() => "https://accounts.google.test/authorize");

jest.mock("googleapis", () => ({
  google: {
    auth: {
      OAuth2: jest.fn().mockImplementation(() => ({
        setCredentials: jest.fn(),
        generateAuthUrl: mockGenerateAuthUrl,
        getToken: mockGetToken,
      })),
    },
    gmail: jest.fn(() => ({
      users: {
        messages: {
          send: mockSend,
        },
      },
    })),
  },
}));

const pool = require("../config/db");
const emailService = require("../services/emailService");
const { PDFDocument } = require("pdf-lib");

function scheduleRow(overrides = {}) {
  return {
    id: 1,
    groupId: 1,
    groupName: "Team Alpha",
    projectTitle: "Capstone Project",
    scheduleTitle: "Final Defense",
    description: "Present the final system.",
    defenseDate: "2026-12-20",
    startTime: "09:00",
    endTime: "10:00",
    roomId: 1,
    roomName: "Room 101",
    status: "draft",
    members: [
      { fullName: "Student One", email: "student@example.com" },
    ],
    panelists: [
      { id: 1, name: "Panelist One", email: "panelist@example.com" },
    ],
    ...overrides,
  };
}

function mockValidInvitationChecks() {
  pool.query
    .mockResolvedValueOnce({ rows: [scheduleRow()] })
    .mockResolvedValueOnce({ rows: [] });
}

describe("email invitation generation", () => {
  beforeEach(() => {
    process.env.GOOGLE_CLIENT_ID = "client-id";
    process.env.GOOGLE_CLIENT_SECRET = "client-secret";
    process.env.GOOGLE_REDIRECT_URI = "http://localhost:3000/api/oauth/callback";
    process.env.GOOGLE_REFRESH_TOKEN = "refresh-token";
    pool.query.mockReset();
    mockSend.mockReset();
    mockGetToken.mockReset().mockResolvedValue({
      tokens: { refresh_token: "refresh-token" },
    });
    mockGenerateAuthUrl.mockClear();
  });

  test("generates a PDF attachment for a complete schedule", async () => {
    const pdf = await emailService.generateSchedulePdf({
      scheduleTitle: "Final Defense",
      projectTitle: "Capstone Project",
      groupName: "Team Alpha",
      defenseDate: "2026-12-20",
      startTime: "09:00",
      endTime: "10:00",
      roomName: "Room 101",
      members: [{ fullName: "Student One", email: "student@example.com" }],
      panelists: [{ name: "Panelist One", email: "panelist@example.com" }],
      description: "Present the final system.",
    });

    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.length).toBeGreaterThan(100);
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    const document = await PDFDocument.load(pdf);
    expect(document.getPage(0).getWidth()).toBeGreaterThan(
      document.getPage(0).getHeight()
    );
  });

  test("includes assigned people and schedule details in the email body", () => {
    const text = emailService.buildInvitationText(scheduleRow());
    expect(text).toContain("Group: Team Alpha");
    expect(text).toContain("Defense date: December 20, 2026");
    expect(text).toContain("Student One (student@example.com)");
    expect(text).toContain("Panelist One (panelist@example.com)");
  });

  test("builds a Gmail MIME message with a PDF attachment", () => {
    const raw = emailService.buildMimeMessage(
      scheduleRow(),
      Buffer.from("%PDF-test"),
      ["student@example.com"]
    );
    const message = Buffer.from(raw, "base64url").toString();

    expect(message).toContain("Subject: Capstone Defense Schedule Invitation");
    expect(message).toContain('filename="capstone-defense-schedule.pdf"');
    expect(message).toContain("To: student@example.com");
    expect(message).toContain(Buffer.from("%PDF-test").toString("base64"));
  });

  test("creates the Gmail authorization URL with the send scope", () => {
    expect(emailService.getAuthorizationUrl())
      .toBe("https://accounts.google.test/authorize");
    expect(mockGenerateAuthUrl).toHaveBeenCalledWith({
      access_type: "offline",
      prompt: "consent",
      scope: ["https://www.googleapis.com/auth/gmail.send"],
    });
  });

  test("exchanges the OAuth code for a refresh token", async () => {
    await expect(emailService.exchangeAuthorizationCode("auth-code"))
      .resolves.toEqual({ refresh_token: "refresh-token" });
    expect(mockGetToken).toHaveBeenCalledWith("auth-code");
  });

  test("sends PDF invitations through the Gmail API and publishes after acceptance", async () => {
    mockValidInvitationChecks();
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    mockSend.mockResolvedValue({ data: { id: "gmail-message-id" } });

    await expect(emailService.sendInvitations(1)).resolves.toMatchObject({
      status: "published",
      sent: 2,
      failed: 0,
    });

    expect(mockSend).toHaveBeenCalledTimes(2);
    const request = mockSend.mock.calls[0][0];
    expect(request.userId).toBe("me");
    const message = Buffer.from(request.requestBody.raw, "base64url").toString();
    expect(message).toContain("To: student@example.com");
    expect(message).toContain('filename="capstone-defense-schedule.pdf"');
    expect(message).toContain("JVBERi0x");
    expect(pool.query.mock.calls.some((call) =>
      call[0].includes("SET status = 'published'")
    )).toBe(true);
  });

  test("deduplicates a shared student and panelist email address", async () => {
    pool.query
      .mockResolvedValueOnce({
        rows: [scheduleRow({
          members: [{ fullName: "Shared Person", email: "shared@example.com" }],
          panelists: [{ id: 1, name: "Shared Person", email: "shared@example.com" }],
        })],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    mockSend.mockResolvedValue({ data: { id: "gmail-message-id" } });

    await expect(emailService.sendInvitations(1)).resolves.toMatchObject({
      sent: 1,
      recipients: 1,
    });
    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  test("records failed invitations without publishing and retries only failed recipients", async () => {
    const logError = jest.spyOn(console, "error").mockImplementation(() => {});
    mockValidInvitationChecks();
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    mockSend.mockRejectedValue(new Error("Gmail unavailable"));

    await expect(emailService.sendInvitations(1)).resolves.toMatchObject({
      status: "draft",
      sent: 0,
      failed: 2,
    });

    expect(pool.query.mock.calls.some((call) =>
      call[0].includes("status = 'failed'")
    )).toBe(true);
    expect(pool.query.mock.calls.some((call) =>
      call[0].includes("SET status = 'published'")
    )).toBe(false);
    logError.mockRestore();
  });

  test("requires OAuth configuration before attempting delivery", async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GOOGLE_REDIRECT_URI;
    mockValidInvitationChecks();
    pool.query.mockResolvedValueOnce({ rows: [] });

    await expect(emailService.sendInvitations(1)).rejects.toMatchObject({
      statusCode: 503,
      message: "Google OAuth is not configured. Missing: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI",
    });
    expect(mockSend).not.toHaveBeenCalled();
  });

  test("requires a refresh token before attempting delivery", async () => {
    delete process.env.GOOGLE_REFRESH_TOKEN;
    mockValidInvitationChecks();
    pool.query.mockResolvedValueOnce({ rows: [] });

    await expect(emailService.sendInvitations(1)).rejects.toMatchObject({
      statusCode: 503,
      message: "Google refresh token is not configured. Complete OAuth authorization first.",
    });
    expect(mockSend).not.toHaveBeenCalled();
  });
});
