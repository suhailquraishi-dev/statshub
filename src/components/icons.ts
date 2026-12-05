import {
  ALargeSmall, BadgeCheck, Baseball, Basketball, Bell, BookOpen, Bookmark, CalendarDays, ChartColumn, Check,
  CircleAlert, CircleCheck, CircleUser, CircleX, Clock, Copy, ExternalLink, FootballHelmet, Gavel, GitCompareArrows, House, Info,
  LandPlot, Lightbulb, Link as LinkIcon, ListOrdered, Lock, LogIn, LogOut, Mail, MapPin, Medal, Menu, MessageSquare,
  MessagesSquare, PenLine, Puzzle, Search, Settings, Shield, ShieldHalf, Star, Swords, Target, ThumbsUp,
  TrendingUp, User, WifiOff, X,
  type LucideIcon,
} from "lucide-react";

/**
 * The one icon registry. Every icon on the site is asked for by what it means, so one meaning
 * always gets one picture. All icons are Lucide (named imports, so only these ship).
 * To add one: check the name exists in lucide-react, add it to a group below, and it shows up
 * on the showcase page (/fanpulse/dev/icons).
 */
export const ICON_GROUPS = {
  Navigation: {
    home: [House, "Home"],
    games: [FootballHelmet, "Games and matchups"],
    schedule: [CalendarDays, "Schedule, game day"],
    standings: [ListOrdered, "Standings"],
    teams: [Shield, "Teams"],
    stats: [ChartColumn, "Statistics, add a stat"],
    discussion: [MessageSquare, "One fan discussion, comments"],
    discussions: [MessagesSquare, "All fan discussions"],
    picks: [Target, "Predictions (Sunday Six)"],
    puzzle: [Puzzle, "Daily Huddle puzzle"],
    verdict: [Gavel, "Fan verdicts"],
    glossary: [BookOpen, "Stat glossary"],
    menu: [Menu, "Open the menu"],
    close: [X, "Close"],
    search: [Search, "Search"],
  },
  Account: {
    profile: [CircleUser, "My account"],
    signIn: [LogIn, "Sign in"],
    signOut: [LogOut, "Sign out"],
    settings: [Settings, "Settings"],
    notifications: [Bell, "Notifications, follow"],
    bookmark: [Bookmark, "Saved"],
    myTeam: [Star, "My team"],
    textSize: [ALargeSmall, "Text size"],
    editor: [PenLine, "Editor tools"],
  },
  "Game and stats": {
    kickoff: [Clock, "Kickoff time"],
    venue: [MapPin, "Stadium, venue"],
    offense: [Swords, "Offense"],
    defense: [ShieldHalf, "Defense"],
    player: [User, "Player"],
    compare: [GitCompareArrows, "Compare two teams or players"],
    form: [TrendingUp, "Recent form, trend"],
    leaders: [Medal, "League leaders"],
  },
  "Status and actions": {
    check: [Check, "Has the edge, your choice, saved"],
    correct: [CircleCheck, "Correct answer"],
    wrong: [CircleX, "Wrong answer"],
    locked: [Lock, "Locked at kickoff"],
    verified: [BadgeCheck, "Confirmed by an ES editor"],
    info: [Info, "Data sources"],
    offline: [WifiOff, "Offline"],
    agree: [ThumbsUp, "Agree with a comment"],
    goodPoint: [Lightbulb, "Good point on a comment"],
    copyLink: [LinkIcon, "Copy link"],
    copy: [Copy, "Copy a code or invite"],
    error: [CircleAlert, "Something went wrong"],
    email: [Mail, "Email"],
    external: [ExternalLink, "Opens another site"],
  },
  "Other sports (reserved)": {
    basketball: [Basketball, "Basketball"],
    baseball: [Baseball, "Baseball"],
    golf: [LandPlot, "Golf"],
  },
} as const satisfies Record<string, Record<string, readonly [LucideIcon, string]>>;

type Groups = typeof ICON_GROUPS;
export type IconName = { [G in keyof Groups]: keyof Groups[G] }[keyof Groups];

export const ICONS = Object.assign({}, ...Object.values(ICON_GROUPS).map((g) =>
  Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v[0]])),
)) as Record<IconName, LucideIcon>;

/** Size tokens (px at Standard text; they follow the reader's text size). Stroke is in Lucide's 24-unit grid. */
export const ICON_SIZES = {
  xs: { px: 14, stroke: 1.75, use: "Inside small labels" },
  sm: { px: 16, stroke: 1.75, use: "Metadata lines, small buttons" },
  md: { px: 18, stroke: 1.75, use: "Default: buttons, lists" },
  nav: { px: 20, stroke: 1.75, use: "Navigation rows" },
  lg: { px: 24, stroke: 1.75, use: "Status lines" },
  feature: { px: 32, stroke: 1.5, use: "Feature rows" },
  empty: { px: 44, stroke: 1.25, use: "Empty states" },
} as const;
export type IconSize = keyof typeof ICON_SIZES;
