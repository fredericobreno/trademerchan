const MAILPIT = 'http://localhost:8025/api/v1';

export const clearMail = () =>
  fetch(`${MAILPIT}/messages`, { method: 'DELETE' });

/** Text of the latest e-mail sent to `to`, waiting for it to arrive. */
export const latestMailText = async (to: string) => {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(
      `${MAILPIT}/search?query=${encodeURIComponent(`to:${to}`)}`,
    );
    const body = (await res.json()) as {
      messages: { ID: string; Subject: string }[];
    };
    const id = body.messages[0]?.ID;
    if (id) {
      const msg = (await (await fetch(`${MAILPIT}/message/${id}`)).json()) as {
        Text: string;
        Subject: string;
      };
      return msg;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`No e-mail for ${to}`);
};
