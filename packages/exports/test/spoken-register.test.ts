import { describe, expect, it } from "vitest";
import { spokenHindi } from "../src/spoken-register.js";

const kavya = (s: string) => spokenHindi(s, { female: true });

describe("spokenHindi", () => {
  it("says यह / वह the way North India speaks them, and leaves यहाँ / वहाँ alone", () => {
    expect(spokenHindi("यह offer आज live है। वह दुकान पास में है।")).toBe("ये offer आज live है। वो दुकान पास में है।");
    expect(spokenHindi("यहाँ और वहाँ")).toBe("यहाँ और वहाँ");
  });

  it("makes Kavya's first person feminine, before a danda too", () => {
    expect(kavya("आसपास की दुकानें देख रहा हूँ।")).toBe("आसपास की दुकानें देख रही हूँ।");
    expect(kavya("मैं बता सकता हूँ।")).toBe("मैं बता सकती हूँ।");
    expect(kavya("मैं आपको बताता हूँ।")).toBe("मैं आपको बताती हूँ।");
    expect(kavya("फिर मैं पूछूँगा और रील बनाऊँगा।")).toBe("फिर मैं पूछूँगी और रील बनाऊँगी।");
    expect(kavya("मैं मदद करूंगा।")).toBe("मैं मदद करूंगी।");
    expect(kavya("अभी मैं ये नहीं कर पाया।")).toBe("अभी मैं ये नहीं कर पाई।");
    expect(kavya("मैं देख रहा था, फिर")).toBe("मैं देख रही थी, फिर");
  });

  it("leaves other people's verbs, ने-clauses and mid-clause words as they are", () => {
    expect(kavya("मैं देखती हूँ कि वो क्या कर रहा था।")).toBe("मैं देखती हूँ कि वो क्या कर रहा था।");
    expect(kavya("मैंने देखा कि ये चल रहा है।")).toBe("मैंने देखा कि ये चल रहा है।");
    expect(kavya("मैं आपको पता करके बताती हूँ।")).toBe("मैं आपको पता करके बताती हूँ।");
    expect(kavya("मैं गई थी, सस्ता था।")).toBe("मैं गई थी, सस्ता था।");
    expect(kavya("मैं बढ़िया हूँ, शुक्रिया!")).toBe("मैं बढ़िया हूँ, शुक्रिया!");
  });

  it("changes no gender unless asked", () => {
    expect(spokenHindi("देख रहा हूँ।")).toBe("देख रहा हूँ।");
  });
});
