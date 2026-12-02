/**
 * Stadium photos for the featured matchup card on the home page.
 *
 * A photo shows only when the game's venue has an entry here; otherwise the card stays plain.
 * Photos are from Wikimedia Commons under free licences; authors, licences and source links are in
 * `project-docs/stadium-photo-credits.md`, and each card shows its credit as a link (required by the
 * CC BY and CC BY-SA licences, so never drop it).
 * To add one: a landscape JPEG about 1400px wide, under 300 KB, in `public/stadiums/`, with its credit.
 * Never add a photo for a demo (fictional) venue.
 */
export interface StadiumPhoto { src: string; credit?: string; href?: string }

/** [names the stats provider may use for the venue, photo] */
const PHOTOS: [string[], StadiumPhoto][] = [
  [["US Bank Stadium", "U.S. Bank Stadium"], { src: "/stadiums/us-bank-stadium.jpg", credit: "Photo: Lectrician2 / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:U.S._Bank_Stadium_(cropped).jpg"}],
  [["NRG Stadium"], { src: "/stadiums/nrg-stadium.jpg", credit: "Photo: Carlos.dkfi / Wikimedia Commons, CC0", href: "https://commons.wikimedia.org/wiki/File:Nrg_stadium.jpg"}],
  [["Gillette Stadium"], { src: "/stadiums/gillette-stadium.jpg", credit: "Photo: Art N. / Wikimedia Commons, CC BY 2.0", href: "https://commons.wikimedia.org/wiki/File:Gillette_Stadium_(Top_View).jpg"}],
  [["Raymond James Stadium"], { src: "/stadiums/raymond-james-stadium.jpg", credit: "Photo: Devin Morris / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:Raymond_James_Stadium_Aerial_(2).jpg"}],
  [["Ford Field"], { src: "/stadiums/ford-field.jpg", credit: "Photo: Michael Barera / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:Detroit_December_2015_09_(Ford_Field).jpg"}],
  [["Huntington Bank Field", "Cleveland Browns Stadium"], { src: "/stadiums/huntington-bank-field.jpg", credit: "Photo: Cards84664 / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:FirstEnergy_Stadium_50_yardline_panorama.png"}],
  [["Lumen Field"], { src: "/stadiums/lumen-field.jpg", credit: "Photo: SounderBruce / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:2026_FIFA_World_Cup_-_Belgium_v._Egypt_in_Seattle_-_04.jpg"}],
  [["Acrisure Stadium"], { src: "/stadiums/acrisure-stadium.jpg", credit: "Photo: Cramerwiki / Wikimedia Commons, CC0", href: "https://commons.wikimedia.org/wiki/File:Acrisure_Stadium_2024.jpg"}],
  [["MetLife Stadium"], { src: "/stadiums/metlife-stadium.jpg", credit: "Photo: Anthony Quintano / Wikimedia Commons, CC BY 2.0", href: "https://commons.wikimedia.org/wiki/File:Metlife_stadium_(Aerial_view).jpg"}],
  [["Mercedes-Benz Stadium"], { src: "/stadiums/mercedes-benz-stadium.jpg", credit: "Photo: Atlanta Falcons / Wikimedia Commons, CC BY 3.0", href: "https://commons.wikimedia.org/wiki/File:Mercedes_Benz_Stadium_time_lapse_capture_2017-08-13.jpg"}],
  [["SoFi Stadium"], { src: "/stadiums/sofi-stadium.jpg", credit: "Photo: Troutfarm27 / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:SoFi_Stadium_2023.jpg"}],
  [["Caesars Superdome", "Mercedes-Benz Superdome"], { src: "/stadiums/caesars-superdome.jpg", credit: "Photo: DHSgov / Wikimedia Commons, Public domain", href: "https://commons.wikimedia.org/wiki/File:DHS_Agencies_Support_Super_Bowl_LIX_Security_February_2025_-_108.jpg"}],
  [["Lincoln Financial Field"], { src: "/stadiums/lincoln-financial-field.jpg", credit: "Photo: Dough4872 / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:Lincoln_Financial_Field,_Philadelphia,_Pennsylvania,_United_States.jpg"}],
  [["Soldier Field"], { src: "/stadiums/soldier-field.jpg", credit: "Photo: Sea Cow / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:Soldier_Field_S.jpg"}],
  [["Highmark Stadium"], { src: "/stadiums/highmark-stadium.jpg", credit: "Photo: Dekema / Wikimedia Commons, CC0", href: "https://commons.wikimedia.org/wiki/File:Bills_Stadium_May26.jpg"}],
  [["Allegiant Stadium"], { src: "/stadiums/allegiant-stadium.jpg", credit: "Photo: U.S. Customs and Border Protection / Wikimedia Commons, Public domain", href: "https://commons.wikimedia.org/wiki/File:Allegiant_Stadium_Street_View_on_Super_Bowl_LVIII.jpg"}],
  [["Empower Field at Mile High"], { src: "/stadiums/empower-field-at-mile-high.jpg", credit: "Photo: Pdubs.94 / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:Empower_Field_at_Mile_High_20241001.jpg"}],
  [["Paycor Stadium"], { src: "/stadiums/paycor-stadium.jpg", credit: "Photo: JonRidinger / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:Paul_Brown_Stadium_interior_2017.jpg"}],
  [["Lucas Oil Stadium"], { src: "/stadiums/lucas-oil-stadium.jpg", credit: "Photo: Carol M. Highsmith / Wikimedia Commons, Public domain", href: "https://commons.wikimedia.org/wiki/File:Aerial_view_of_Indianapolis,_Indiana,_with_a_focus_on_Lucas_Oil_Stadium,_highsm.40934.jpg"}],
  [["Hard Rock Stadium"], { src: "/stadiums/hard-rock-stadium.jpg", credit: "Photo: elisfkc2 / Wikimedia Commons, CC BY-SA 2.0", href: "https://commons.wikimedia.org/wiki/File:Hard_Rock_Stadium_for_Super_Bowl_LIV_(49606710103).jpg"}],
  [["AT&T Stadium"], { src: "/stadiums/at-t-stadium.jpg", credit: "Photo: Michael Barera / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:Arlington_June_2020_4_(AT%26T_Stadium).jpg"}],
  [["State Farm Stadium"], { src: "/stadiums/state-farm-stadium.jpg", credit: "Photo: Troutfarm27 / Wikimedia Commons, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:State_Farm_Stadium_2022.jpg"}],
  [["Levi's Stadium"], { src: "/stadiums/levi-s-stadium.jpg", credit: "Photo: U.S. Customs and Border Protection / Wikimedia Commons, Public domain", href: "https://commons.wikimedia.org/wiki/File:Levi%27s_Stadium_in_February_2016_prior_to_Super_Bowl_50_(24398261729).jpg"}],
  [["M&T Bank Stadium"], { src: "/stadiums/m-t-bank-stadium.jpg", credit: "Photo: Quintin Soloviev / Wikimedia Commons, CC BY 4.0", href: "https://commons.wikimedia.org/wiki/File:M%26T_Bank_Stadium_in_Baltimore.jpg"}],
  [["EverBank Stadium"], { src: "/stadiums/everbank-stadium.jpg", credit: "Photo: Quintin Soloviev / Wikimedia Commons, CC BY 4.0", href: "https://commons.wikimedia.org/wiki/File:EverBank_Stadium_aerial_view.jpg"}],
  [["Bank of America Stadium"], { src: "/stadiums/bank-of-america-stadium.jpg", credit: "Photo: Quintin Soloviev / Wikimedia Commons, CC BY 4.0", href: "https://commons.wikimedia.org/wiki/File:Aerial_view_of_Bank_of_America_Stadium_in_Charlotte.jpg"}],
  [["Lambeau Field"], { src: "/stadiums/lambeau-field.jpg", credit: "Photo: Tony Webster / Wikimedia Commons, CC BY 2.0", href: "https://commons.wikimedia.org/wiki/File:Lambeau_Field_-_Green_Bay_Packers_Football_Stadium_-_Wisconsin.jpg"}],
  [["Arrowhead Stadium", "GEHA Field at Arrowhead Stadium"], { src: "/stadiums/arrowhead-stadium.jpg", credit: "Photo: Ichabod / Wikimedia Commons, CC BY-SA 3.0", href: "https://commons.wikimedia.org/wiki/File:Aerial_view_of_Arrowhead_Stadium_08-31-2013.jpg"}],
  [["Northwest Stadium", "Commanders Field", "FedExField"], { src: "/stadiums/northwest-stadium.jpg", credit: "Photo: Maryland GovPics / Wikimedia Commons, CC BY 2.0", href: "https://commons.wikimedia.org/wiki/File:Commanders_vs_Giants_(53345178211).jpg"}],
];

const key = (s: string) => s.toLowerCase().replace(/&amp;/g, "&").replace(/[^a-z0-9]/g, "");
const BY_NAME = new Map(PHOTOS.flatMap(([names, photo]) => names.map((n) => [key(n), photo] as const)));

export function stadiumPhoto(venue: string | null | undefined): StadiumPhoto | null {
  return (venue && BY_NAME.get(key(venue))) || null;
}
