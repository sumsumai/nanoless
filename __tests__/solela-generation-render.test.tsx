/**
 * End-to-end format check for Solela-powered generation.
 *
 * The open question after wiring generation through Solela's Anthropic
 * upstream was: does a Claude model, given nanoless's actual system
 * prompt, emit openui-lang the renderer accepts? These two programs were
 * produced by a Claude model following that exact prompt (src/genos/
 * generated/system-prompt.ts) for real requests, then rendered here
 * through the real @openuidev/react-lang Renderer + the RN library — the
 * same path a live screen takes. If they render with their invented
 * content, the generation format is compatible.
 */
import { Renderer } from "@openuidev/react-lang";
import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

jest.mock("react-native-webview", () => ({ WebView: () => null }));

// eslint-disable-next-line import/first
import { genosLibrary } from "../src/genos/library";

// Prompt "weather for San Francisco" — dashboard pattern (HeroStat →
// StatTiles → one chart → list), every row actioned, positional args.
const WEATHER_SCREEN = `root = Card([header, temp, tiles, chart, hourlyTitle, hourly])
header = CardHeader("San Francisco", "Partly Cloudy · Updated 3:42 PM")
temp = HeroStat("18°", "FEELS LIKE 16°", "H:21° L:13°")
tiles = StatTiles([{label: "Humidity", value: "72%", icon: "droplets"}, {label: "Wind", value: "14 mph", icon: "wind"}, {label: "UV Index", value: "4", icon: "sun"}])
chart = LineChart(["3PM", "4PM", "5PM", "6PM", "7PM", "8PM"], [temps], "natural")
temps = Series("Temp", [18, 18, 17, 16, 15, 14])
hourlyTitle = TextContent("Next hours", "large-heavy")
hourly = ListBlock([h1, h2, h3])
h1 = ListItem("4:00 PM", "Partly cloudy", "cloud", "18°", Action([@ToAssistant("Open the 4 PM hourly detail: temperature HeroStat, feels-like, wind and precipitation KVList")]))
h2 = ListItem("5:00 PM", "Cloudy", "cloud", "17°", Action([@ToAssistant("Open the 5 PM hourly detail: temperature HeroStat, humidity and wind KVList")]))
h3 = ListItem("6:00 PM", "Light fog rolling in", "cloud-rain", "16°", Action([@ToAssistant("Open the 6 PM hourly detail: fog visibility, temperature and wind KVList")]))`;

// Prompt "food delivery near me" — media-first (hero image, chips,
// thumbnail rows), standalone CTA.
const FOOD_SCREEN = `root = Card([hero, chips, title, list, cta])
hero = ImageBlock("/api/img?q=ramen+bowl&seed=11&w=800&h=440", "Tonight's pick: Ippudo Ramen")
chips = Chips(["All", "Ramen", "Sushi", "Thai", "Under 30 min"])
title = TextContent("Popular near you", "large-heavy")
list = ListBlock([r1, r2, r3])
r1 = ListItem("Ippudo Ramen", "4.8 ★ · 22 min · $$", {src: "/api/img?q=ramen&seed=12&w=200&h=200", alt: "Ippudo Ramen"}, null, Action([@ToAssistant("Open the Ippudo Ramen screen: hero photo, rating KVList, and a menu list of 6 ramen bowls with prices")]))
r2 = ListItem("Sakura Sushi", "4.7 ★ · 28 min · $$$", {src: "/api/img?q=sushi&seed=13&w=200&h=200", alt: "Sakura Sushi"}, null, Action([@ToAssistant("Open the Sakura Sushi screen: hero photo, rating KVList, and a menu of 6 rolls with prices")]))
r3 = ListItem("Bangkok Bowl", "4.6 ★ · 25 min · $$", {src: "/api/img?q=thai+curry&seed=14&w=200&h=200", alt: "Bangkok Bowl"}, null, Action([@ToAssistant("Open the Bangkok Bowl screen: hero photo, rating KVList, and a menu of 6 Thai dishes with prices")]))
cta = Buttons([track])
track = Button("Track current order", Action([@ToAssistant("Open the order tracking screen: courier row, ETA HeroStat, a MapView of the route, and an order summary KVList")]), "secondary")`;

function renderProgram(program: string): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<Renderer response={program} library={genosLibrary} isStreaming={false} />);
  });
  return tree;
}

const asText = (tree: ReactTestRenderer) => JSON.stringify(tree.toJSON());

describe("Claude-generated openui-lang renders through the real pipeline", () => {
  it("renders the weather dashboard (HeroStat + StatTiles + LineChart + list)", () => {
    const tree = renderProgram(WEATHER_SCREEN);
    const text = asText(tree);
    expect(text).toContain("San Francisco");
    expect(text).toContain("18°");
    expect(text).toContain("FEELS LIKE 16°");
    expect(text).toContain("72%");
    expect(text).toContain("Light fog rolling in");
    act(() => tree.unmount());
  });

  it("renders the food screen (ImageBlock + Chips + thumbnail rows + CTA)", () => {
    const tree = renderProgram(FOOD_SCREEN);
    const text = asText(tree);
    expect(text).toContain("Popular near you");
    expect(text).toContain("Ippudo Ramen");
    expect(text).toContain("4.8 ★ · 22 min · $$");
    expect(text).toContain("Track current order");
    act(() => tree.unmount());
  });

  it("streams the weather screen mid-parse without crashing", () => {
    const partial = WEATHER_SCREEN.slice(0, Math.floor(WEATHER_SCREEN.length * 0.45));
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(<Renderer response={partial} library={genosLibrary} isStreaming />);
    });
    expect(tree.toJSON()).toBeTruthy();
    act(() => tree.unmount());
  });
});
