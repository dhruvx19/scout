import { describe, expect, it } from "vitest";
import { isMapsLink, readHeard } from "./hero-talk";

describe("reading what the owner said in the hero", () => {
  it("keeps a spoken shop and area, minus 'meri dukaan ka naam ... hai'", () => {
    expect(readHeard("meri dukaan ka naam Ajanta Sweets Civil Lines Bareilly hai")).toEqual({ kind: "shop", query: "Ajanta Sweets Civil Lines Bareilly" });
    expect(readHeard("Karachi Bakery Banjara Hills Hyderabad")).toEqual({ kind: "shop", query: "Karachi Bakery Banjara Hills Hyderabad" });
    expect(readHeard("my shop is Anand Sweets in Jayanagar")).toEqual({ kind: "shop", query: "Anand Sweets in Jayanagar" });
    expect(readHeard("अजंता स्वीट्स सिविल लाइन्स बरेली")).toMatchObject({ kind: "shop" });
  });
  it("hears a request for help with the link, in Hinglish, Hindi and English", () => {
    for (const s of ["link kaise milega", "mujhe nahi pata link kahan hai", "how do I get the maps link", "लिंक कैसे मिलेगा"]) expect(readHeard(s)).toEqual({ kind: "help" });
  });
  it("asks again for filler or one word", () => {
    for (const s of ["haan", "ok", "hmm", "Ajanta"]) expect(readHeard(s).kind).toBe("short");
    expect(readHeard("  ").kind).toBe("empty");
  });
  it("recognises Maps links", () => {
    expect(isMapsLink("https://maps.app.goo.gl/vsKyVYEAn8jbN66p7")).toBe(true);
    expect(isMapsLink("https://www.google.com/maps/place/Vidyarthi+Bhavan")).toBe(true);
    expect(isMapsLink("ajantasweets.com")).toBe(false);
  });
});

import { FOUND_SAID, GREETING as G2, HEARD_CUSTOMERS_SAID, SEARCHING_SAID, streetOf } from "./hero-talk";
describe("Scout's persona lines", () => {
  it("introduces itself as Scout, never as a person", () => {
    for (const l of Object.values(G2)) expect(l).toMatch(/Scout/);
  });
  it("names the street the shop is on, in each language", () => {
    expect(streetOf("Kali Bari Road, Shyam Ganj, Bareilly 243005")).toBe("Kali Bari Road");
    expect(FOUND_SAID.hinglish("Ajanta Sweets", "Kali Bari Road")).toBe("Mil gayi, Kali Bari Road wali Ajanta Sweets. Ab aas-paas dekh raha hoon.");
    expect(FOUND_SAID.english("Ajanta Sweets")).toBe("Found it: Ajanta Sweets. Now looking around it.");
  });
  it("keeps the owner’s shop name and says what is being checked without promising a time", () => {
    expect(SEARCHING_SAID.hinglish("Ajanta Sweets")).toBe("Achha, Ajanta Sweets. Aas-paas ki dukaanein aur reviews dekh raha hoon.");
    expect(SEARCHING_SAID.hindi("अजंता स्वीट्स")).toBe("अच्छा, अजंता स्वीट्स। आसपास की दुकानें और रिव्यू देख रही हूँ।");
    expect(SEARCHING_SAID.english("Ajanta Sweets")).toBe("Got it, Ajanta Sweets. I'm checking nearby shops and reviews.");
  });
  it("attributes review phrases without claiming they are the most common", () => {
    expect(HEARD_CUSTOMERS_SAID.hinglish("kaju katli")).toBe('Reviews mein "kaju katli" ka zikr mila.');
    expect(HEARD_CUSTOMERS_SAID.hindi("kaju katli")).toBe('रिव्यू में "kaju katli" का ज़िक्र मिला।');
    expect(HEARD_CUSTOMERS_SAID.english("kaju katli")).toBe('Some of the reviews mention "kaju katli".');
  });
});

import { heroLangOf } from "./hero-talk";
describe("heroLangOf", () => {
  it("distinguishes English is from is hafte", () => {
    expect(heroLangOf("my shop is Ajanta Sweets in Bareilly")).toBe("english");
    expect(heroLangOf("is hafte kya bechein", "english")).toBe("hinglish");
  });
  it("reads Devanagari as Hindi", () => expect(heroLangOf("मेरी दुकान अजंता स्वीट्स है")).toBe("hindi"));
  it("reads everyday Hindi in Roman letters as Hinglish", () => expect(heroLangOf("meri dukaan Ajanta Sweets hai, Civil Lines mein", "english")).toBe("hinglish"));
  it("reads a plain English sentence as English", () => expect(heroLangOf("What should my bakery sell this week?")).toBe("english"));
  it("keeps the current language for a bare shop name and area", () => {
    expect(heroLangOf("Karachi Bakery, Banjara Hills", "english")).toBe("english");
    expect(heroLangOf("Karachi Bakery, Banjara Hills", "hinglish")).toBe("hinglish");
  });
});
