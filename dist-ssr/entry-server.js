import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { renderToString } from "react-dom/server";
import fs from "node:fs";
import path from "node:path";
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, Calendar, Check, ChevronLeft, ChevronRight, Compass, Database, Edit3, ExternalLink, Eye, EyeOff, Facebook, FileText, Globe, ImagePlus, Instagram, Layers, LayoutGrid, Linkedin, LogOut, Mail, MapPin, Menu, Newspaper, Plus, Search, Settings, ShieldAlert, ShieldCheck, ShoppingBag, Trash2, Upload, User, Users, X, Youtube } from "lucide-react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { Timestamp, collection, deleteDoc, doc, getDoc, getDocFromServer, getDocs, getFirestore, limit, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { initializeApp } from "firebase/app";
// src/types/store.ts
var DEFAULT_PRODUCTION_SPECS = [
	{
		title: "Smyth-Sewn Archival Binding",
		detail: "Thread-sewn signatures on acid-free 120gsm stock designed to open flat and endure decades."
	},
	{
		title: "Uncoated Munken Cotton Paper",
		detail: "Rich tactile paper stock calibrated for monochrome plates, architectural linework, and fine typography."
	},
	{
		title: "Official Press Colophon",
		detail: "First-printing numbered editions published by h1 Publishing with verifiable ISBN records."
	},
	{
		title: "Archival Permanence",
		detail: "Collected in architectural libraries, design studios, and botanical archives worldwide."
	}
];
var DEFAULT_FOOTER_NAV_LINKS = [
	{
		label: "Home",
		target: "home"
	},
	{
		label: "Books",
		target: "books"
	},
	{
		label: "Authors",
		target: "authors"
	},
	{
		label: "News",
		target: "news"
	},
	{
		label: "About Us",
		target: "about"
	},
	{
		label: "Contact",
		target: "contact"
	},
	{
		label: "Terms & Conditions",
		target: "terms"
	}
];
var DEFAULT_FOOTER_COLUMNS = [
	{
		heading: "Bookmaking & Paper",
		body: "Smyth-sewn linen bindings on uncoated 120gsm Munken archival cotton stock built to lay flat."
	},
	{
		heading: "Editorial Desks",
		body: "London · Zurich · Tokyo — Quarterly monographs, botanical field notes, and quiet letters."
	},
	{
		heading: "Colophon & Archive",
		body: "Typeset in Fraunces & Plus Jakarta Sans with verifiable ISBN-13 library records on every edition."
	}
];
var DEFAULT_CATEGORIES = [
	"Architecture & Design",
	"Botanical & Natural History",
	"Literary Essays",
	"Fiction & Chronicles"
];
var DEFAULT_LANGUAGES = [
	"English",
	"Malayalam",
	"Hindi",
	"Tamil",
	"Kannada",
	"Telugu",
	"Spanish",
	"French",
	"German",
	"Arabic"
];
function resolveBookLanguage(book) {
	const explicit = (book.language || "").trim();
	if (explicit) return explicit;
	const sample = `${book.title || ""} ${book.description || ""}`;
	if (/[\u0D00-\u0D7F]/.test(sample)) return "Malayalam";
	if (/[\u0B80-\u0BFF]/.test(sample)) return "Tamil";
	if (/[\u0C80-\u0CFF]/.test(sample)) return "Kannada";
	if (/[\u0C00-\u0C7F]/.test(sample)) return "Telugu";
	if (/[\u0900-\u097F]/.test(sample)) return "Hindi";
	if (/[\u0600-\u06FF]/.test(sample)) return "Arabic";
	if (/[\u3040-\u30FF]/.test(sample)) return "Japanese";
	if (/[\uAC00-\uD7AF]/.test(sample)) return "Korean";
	if (/[\u4E00-\u9FFF]/.test(sample)) return "Chinese";
	return "English";
}
function sanitizeBookSlug(raw) {
	return raw.toLowerCase().trim().replace(/['’]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").slice(0, 160);
}
function extractAsciiBookSlug(title) {
	return sanitizeBookSlug(title);
}
function slugifyBookTitle(title) {
	return extractAsciiBookSlug(title) || "edition";
}
function getBookSlug(book) {
	const custom = book.slug ? sanitizeBookSlug(book.slug) : "";
	if (custom) return custom;
	const fromTitle = extractAsciiBookSlug(book.title);
	if (fromTitle) return fromTitle;
	return sanitizeBookSlug(book.id) || book.id;
}
function slugifyAuthorName(name) {
	return name.toLowerCase().trim().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "author";
}
var DEFAULT_STOREFRONT_SETTINGS = {
	directBagEnabled: false,
	amazonEnabled: true,
	amazonLabel: "Buy on Amazon",
	amazonUrlTemplate: "",
	secondaryEnabled: true,
	secondaryLabel: "Buy on Bookshop.org",
	secondaryUrlTemplate: "",
	contactEmail: "press@h1publishing.com",
	instagramEnabled: true,
	instagramUrl: "https://instagram.com/h1publishing",
	twitterEnabled: true,
	twitterUrl: "https://x.com/h1publishing",
	youtubeEnabled: true,
	youtubeUrl: "https://youtube.com/@h1publishing",
	facebookEnabled: false,
	facebookUrl: "",
	linkedinEnabled: false,
	linkedinUrl: "",
	threadsEnabled: false,
	threadsUrl: "",
	tiktokEnabled: false,
	tiktokUrl: "",
	pinterestEnabled: false,
	pinterestUrl: "",
	mastodonEnabled: false,
	mastodonUrl: "",
	heroStyle: "editorial",
	heroScrim: "balanced",
	heroExploreLabel: "Explore the Book",
	heroExploreAction: "scroll",
	heroShowAuthorBtn: true,
	heroAuthorBtnLabel: "Meet the Author",
	heroShowMoreBtn: true,
	heroMoreBtnLabel: "Buy Book",
	heroShowMeta: true,
	heroShowDescription: true,
	carouselBookIds: [],
	homeCategoryOrder: [],
	homeNewsletterEnabled: true,
	homeNewsletterEyebrow: "Press Dispatch",
	homeNewsletterTitle: "",
	homeNewsletterDescription: "",
	homeNewsletterCtaLabel: "Read Dispatch",
	homeNewsletterNewsId: "",
	homeNewsletterPosition: "top",
	footerBrandTitle: "h1 Publishing",
	footerTagline: "Independent literary & monograph publishing house",
	footerShowNav: true,
	footerNavLinks: DEFAULT_FOOTER_NAV_LINKS.map((item) => ({ ...item })),
	footerShowColumns: true,
	footerColumns: DEFAULT_FOOTER_COLUMNS.map((item) => ({ ...item })),
	footerShowSocial: true,
	footerCopyright: "© {year} h1 Publishing. All rights reserved.",
	termsEnabled: true,
	termsRequiredForNewUsers: true,
	termsTitle: "Terms & Conditions",
	termsContent: `## 1. Welcome to h1 Publishing

By accessing **h1publishing.com** or signing in with your Google account, you agree to abide by these Terms & Conditions. If you do not agree, please decline and sign out.

## 2. Reader Accounts & Sign-In

- Reader accounts authenticate via verified Google Sign-In.
- Your display name and verified email address are stored solely to maintain your reader profile and press preferences.
- You are responsible for keeping your Google credentials secure and providing accurate profile details.

## 3. Editorial Content & Intellectual Property

- All book synopses, monographs, interior plates, essays, typography, and press dispatches published on h1 Publishing remain the intellectual property of h1 Publishing and its respective authors.
- You may browse, read, and share links to public pages for personal, non-commercial use. Automated scraping, redistribution, or commercial reproduction without written permission is prohibited.

## 4. Third-Party Bookseller Links

- Purchasing links on edition pages direct you to independent external retailers (such as Amazon or Bookshop.org).
- Any purchases made on third-party websites are governed by those retailers' own terms, pricing, shipping policies, and privacy notices.

## 5. Acceptable Use

You agree not to misuse the platform, attempt unauthorized access to administrative workspaces or private records, or submit harmful links, automated abuse, or deceptive content.

## 6. Updates & Contact

h1 Publishing may revise these Terms & Conditions as our publishing house evolves. Questions regarding these terms or rights inquiries can be directed to [press@h1publishing.com](mailto:press@h1publishing.com).`,
	termsVersion: 1,
	termsUpdatedDate: "2026-12-15"
};
// src/utils/urlSanitizer.ts
var CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;
var DANGEROUS_SCHEME_RE = /^(javascript|data|vbscript|file|blob):/i;
function sanitizeImageUrl(raw, maxLen = 2e3) {
	const trimmed = (raw || "").trim();
	if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return "";
	if (DANGEROUS_SCHEME_RE.test(trimmed) || /^mailto:/i.test(trimmed)) return "";
	if (trimmed.startsWith("//")) return "";
	if (trimmed.startsWith("plate://")) return trimmed.slice(0, maxLen);
	if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed.slice(0, maxLen);
	if (/^https?:\/\//i.test(trimmed)) try {
		const parsed = new URL(trimmed);
		if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString().slice(0, maxLen);
	} catch {
		return "";
	}
	return "";
}
function sanitizeExternalHttpUrl(raw, maxLen = 600) {
	const trimmed = (raw || "").trim();
	if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return "";
	if (DANGEROUS_SCHEME_RE.test(trimmed) || /^(mailto|tel):/i.test(trimmed)) return "";
	if (trimmed.startsWith("//")) return "";
	const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : /^[a-z0-9.-]+\.[a-z]{2,}(?:[/:?#]|$)/i.test(trimmed) ? `https://${trimmed}` : "";
	if (!candidate) return "";
	try {
		const parsed = new URL(candidate);
		if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString().slice(0, maxLen);
	} catch {
		return "";
	}
	return "";
}
function sanitizeHrefTarget(raw, options = {}) {
	const { allowInternalPaths = true, allowMailto = true, maxLen = 600 } = options;
	const trimmed = (raw || "").trim();
	if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return null;
	if (DANGEROUS_SCHEME_RE.test(trimmed) || /^tel:/i.test(trimmed)) return null;
	if (trimmed.startsWith("//")) return null;
	if (allowInternalPaths && trimmed.startsWith("/") && !trimmed.startsWith("//")) return {
		href: trimmed.slice(0, maxLen),
		isInternal: true
	};
	if (allowMailto && /^mailto:/i.test(trimmed)) {
		const rest = trimmed.slice(7);
		const emailPart = rest.split("?")[0].trim();
		if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(emailPart)) return {
			href: `mailto:${rest}`.slice(0, maxLen),
			isInternal: false
		};
		return null;
	}
	const cleanHttp = sanitizeExternalHttpUrl(trimmed, maxLen);
	if (cleanHttp) return {
		href: cleanHttp,
		isInternal: false
	};
	return null;
}
function sanitizeContactEmail(raw) {
	const trimmed = (raw || "").trim().slice(0, 160);
	if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return "";
	return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(trimmed) ? trimmed : "";
}
// src/data/mappers.ts
function coerceIsoTimestamp(val) {
	if (typeof val === "string") return val;
	if (typeof val === "object" && val !== null && "toDate" in val && typeof val.toDate === "function") return val.toDate().toISOString();
}
function mapProductionSpecs(raw) {
	if (!Array.isArray(raw)) return void 0;
	return raw.filter((entry) => typeof entry === "object" && entry !== null).slice(0, 6).map((entry) => ({
		title: String(entry.title ?? "").trim().slice(0, 120),
		detail: String(entry.detail ?? "").trim().slice(0, 400)
	})).filter((entry) => entry.title.length > 0 || entry.detail.length > 0);
}
function mapBuyLinks(raw) {
	if (!Array.isArray(raw)) return void 0;
	return raw.filter((entry) => typeof entry === "object" && entry !== null).slice(0, 6).map((entry) => ({
		label: String(entry.label ?? "").trim().slice(0, 80),
		url: String(entry.url ?? "").trim().slice(0, 600)
	})).filter((entry) => entry.label.length > 0 && entry.url.length > 0);
}
function mapBookHeroScrim(raw) {
	if (raw === "default" || raw === "light" || raw === "balanced" || raw === "deep") return raw;
}
function mapProductDoc(id, data) {
	return {
		id,
		title: String(data.title ?? ""),
		description: String(data.description ?? ""),
		regularPrice: Number(data.regularPrice ?? 0),
		offerPrice: Number(data.offerPrice ?? 0),
		category: String(data.category ?? "Uncategorized"),
		images: Array.isArray(data.images) ? data.images.map(String) : [],
		isActive: Boolean(data.isActive),
		author: typeof data.author === "string" ? data.author : void 0,
		language: typeof data.language === "string" && data.language.trim() ? data.language.trim() : void 0,
		isbn: typeof data.isbn === "string" ? data.isbn : void 0,
		format: typeof data.format === "string" ? data.format : void 0,
		pages: typeof data.pages === "number" ? data.pages : void 0,
		publicationYear: typeof data.publicationYear === "number" ? data.publicationYear : void 0,
		publisher: typeof data.publisher === "string" ? data.publisher : void 0,
		amazonUrl: typeof data.amazonUrl === "string" ? data.amazonUrl : void 0,
		secondaryUrl: typeof data.secondaryUrl === "string" ? data.secondaryUrl : void 0,
		buyLinks: mapBuyLinks(data.buyLinks),
		showProductionSpecs: typeof data.showProductionSpecs === "boolean" ? data.showProductionSpecs : void 0,
		productionSpecs: mapProductionSpecs(data.productionSpecs),
		heroEyebrow: typeof data.heroEyebrow === "string" ? data.heroEyebrow : void 0,
		heroTagline: typeof data.heroTagline === "string" ? data.heroTagline : void 0,
		heroSubtitle: typeof data.heroSubtitle === "string" ? data.heroSubtitle.slice(0, 150) : void 0,
		heroScrim: mapBookHeroScrim(data.heroScrim),
		heroBackgroundImage: typeof data.heroBackgroundImage === "string" && data.heroBackgroundImage.trim() ? data.heroBackgroundImage.trim() : void 0,
		heroPageImage: typeof data.heroPageImage === "string" && data.heroPageImage.trim() ? data.heroPageImage.trim() : void 0,
		heroCoverImage: typeof data.heroCoverImage === "string" && data.heroCoverImage.trim() ? data.heroCoverImage.trim() : void 0,
		slug: typeof data.slug === "string" && data.slug.trim() ? data.slug.trim() : void 0,
		createdAt: coerceIsoTimestamp(data.createdAt),
		updatedAt: coerceIsoTimestamp(data.updatedAt)
	};
}
function mapNewsDoc(id, data) {
	return {
		id,
		title: String(data.title ?? ""),
		summary: typeof data.summary === "string" ? data.summary : void 0,
		markdownContent: String(data.markdownContent ?? ""),
		publishedDate: String(data.publishedDate ?? ""),
		coverImage: typeof data.coverImage === "string" ? data.coverImage : void 0,
		isPublished: Boolean(data.isPublished),
		createdAt: coerceIsoTimestamp(data.createdAt),
		updatedAt: coerceIsoTimestamp(data.updatedAt)
	};
}
function sanitizeFooterTarget(raw) {
	const trimmed = raw.trim().slice(0, 300);
	if (!trimmed) return "";
	if (/^(home|books|authors|news|about|contact|terms)$/i.test(trimmed)) return trimmed.toLowerCase();
	const safe = sanitizeHrefTarget(trimmed, {
		allowInternalPaths: true,
		allowMailto: true,
		maxLen: 300
	});
	return safe ? safe.href : "";
}
function mapFooterNavLinks(raw) {
	if (!Array.isArray(raw)) return void 0;
	return raw.filter((entry) => typeof entry === "object" && entry !== null).slice(0, 10).map((entry) => ({
		label: String(entry.label ?? "").trim().slice(0, 60),
		target: sanitizeFooterTarget(String(entry.target ?? ""))
	})).filter((entry) => entry.label.length > 0 && entry.target.length > 0);
}
function mapFooterColumns(raw) {
	if (!Array.isArray(raw)) return void 0;
	return raw.filter((entry) => typeof entry === "object" && entry !== null).slice(0, 4).map((entry) => ({
		heading: String(entry.heading ?? "").trim().slice(0, 80),
		body: String(entry.body ?? "").trim().slice(0, 400)
	})).filter((entry) => entry.heading.length > 0 || entry.body.length > 0);
}
function parseHeroStyle(raw) {
	return raw === "modal" ? "modal" : "editorial";
}
function parseHeroScrim(raw) {
	if (raw === "light" || raw === "deep") return raw;
	return "balanced";
}
function parseHeroExploreAction(raw) {
	return raw === "modal" ? "modal" : "scroll";
}
function parseHomeNewsletterPosition(raw) {
	return raw === "bottom" ? "bottom" : "top";
}
function mapStorefrontSettingsData(data) {
	return {
		directBagEnabled: typeof data.directBagEnabled === "boolean" ? data.directBagEnabled : DEFAULT_STOREFRONT_SETTINGS.directBagEnabled,
		amazonEnabled: typeof data.amazonEnabled === "boolean" ? data.amazonEnabled : DEFAULT_STOREFRONT_SETTINGS.amazonEnabled,
		amazonLabel: typeof data.amazonLabel === "string" && data.amazonLabel.trim() ? data.amazonLabel : DEFAULT_STOREFRONT_SETTINGS.amazonLabel,
		amazonUrlTemplate: typeof data.amazonUrlTemplate === "string" ? data.amazonUrlTemplate : DEFAULT_STOREFRONT_SETTINGS.amazonUrlTemplate,
		secondaryEnabled: typeof data.secondaryEnabled === "boolean" ? data.secondaryEnabled : DEFAULT_STOREFRONT_SETTINGS.secondaryEnabled,
		secondaryLabel: typeof data.secondaryLabel === "string" && data.secondaryLabel.trim() ? data.secondaryLabel : DEFAULT_STOREFRONT_SETTINGS.secondaryLabel,
		secondaryUrlTemplate: typeof data.secondaryUrlTemplate === "string" ? data.secondaryUrlTemplate : DEFAULT_STOREFRONT_SETTINGS.secondaryUrlTemplate,
		contactEmail: typeof data.contactEmail === "string" ? data.contactEmail : DEFAULT_STOREFRONT_SETTINGS.contactEmail,
		instagramEnabled: typeof data.instagramEnabled === "boolean" ? data.instagramEnabled : DEFAULT_STOREFRONT_SETTINGS.instagramEnabled,
		instagramUrl: typeof data.instagramUrl === "string" ? data.instagramUrl : DEFAULT_STOREFRONT_SETTINGS.instagramUrl,
		twitterEnabled: typeof data.twitterEnabled === "boolean" ? data.twitterEnabled : DEFAULT_STOREFRONT_SETTINGS.twitterEnabled,
		twitterUrl: typeof data.twitterUrl === "string" ? data.twitterUrl : DEFAULT_STOREFRONT_SETTINGS.twitterUrl,
		youtubeEnabled: typeof data.youtubeEnabled === "boolean" ? data.youtubeEnabled : DEFAULT_STOREFRONT_SETTINGS.youtubeEnabled,
		youtubeUrl: typeof data.youtubeUrl === "string" ? data.youtubeUrl : DEFAULT_STOREFRONT_SETTINGS.youtubeUrl,
		facebookEnabled: typeof data.facebookEnabled === "boolean" ? data.facebookEnabled : DEFAULT_STOREFRONT_SETTINGS.facebookEnabled,
		facebookUrl: typeof data.facebookUrl === "string" ? data.facebookUrl : DEFAULT_STOREFRONT_SETTINGS.facebookUrl,
		linkedinEnabled: typeof data.linkedinEnabled === "boolean" ? data.linkedinEnabled : DEFAULT_STOREFRONT_SETTINGS.linkedinEnabled,
		linkedinUrl: typeof data.linkedinUrl === "string" ? data.linkedinUrl : DEFAULT_STOREFRONT_SETTINGS.linkedinUrl,
		threadsEnabled: typeof data.threadsEnabled === "boolean" ? data.threadsEnabled : DEFAULT_STOREFRONT_SETTINGS.threadsEnabled,
		threadsUrl: typeof data.threadsUrl === "string" ? data.threadsUrl : DEFAULT_STOREFRONT_SETTINGS.threadsUrl,
		tiktokEnabled: typeof data.tiktokEnabled === "boolean" ? data.tiktokEnabled : DEFAULT_STOREFRONT_SETTINGS.tiktokEnabled,
		tiktokUrl: typeof data.tiktokUrl === "string" ? data.tiktokUrl : DEFAULT_STOREFRONT_SETTINGS.tiktokUrl,
		pinterestEnabled: typeof data.pinterestEnabled === "boolean" ? data.pinterestEnabled : DEFAULT_STOREFRONT_SETTINGS.pinterestEnabled,
		pinterestUrl: typeof data.pinterestUrl === "string" ? data.pinterestUrl : DEFAULT_STOREFRONT_SETTINGS.pinterestUrl,
		mastodonEnabled: typeof data.mastodonEnabled === "boolean" ? data.mastodonEnabled : DEFAULT_STOREFRONT_SETTINGS.mastodonEnabled,
		mastodonUrl: typeof data.mastodonUrl === "string" ? data.mastodonUrl : DEFAULT_STOREFRONT_SETTINGS.mastodonUrl,
		heroStyle: parseHeroStyle(data.heroStyle),
		heroScrim: parseHeroScrim(data.heroScrim),
		heroExploreLabel: typeof data.heroExploreLabel === "string" && data.heroExploreLabel.trim() ? data.heroExploreLabel : DEFAULT_STOREFRONT_SETTINGS.heroExploreLabel,
		heroExploreAction: parseHeroExploreAction(data.heroExploreAction),
		heroShowAuthorBtn: typeof data.heroShowAuthorBtn === "boolean" ? data.heroShowAuthorBtn : DEFAULT_STOREFRONT_SETTINGS.heroShowAuthorBtn,
		heroAuthorBtnLabel: typeof data.heroAuthorBtnLabel === "string" && data.heroAuthorBtnLabel.trim() ? data.heroAuthorBtnLabel : DEFAULT_STOREFRONT_SETTINGS.heroAuthorBtnLabel,
		heroShowMoreBtn: typeof data.heroShowMoreBtn === "boolean" ? data.heroShowMoreBtn : DEFAULT_STOREFRONT_SETTINGS.heroShowMoreBtn,
		heroMoreBtnLabel: typeof data.heroMoreBtnLabel === "string" && data.heroMoreBtnLabel.trim() ? data.heroMoreBtnLabel : DEFAULT_STOREFRONT_SETTINGS.heroMoreBtnLabel,
		heroShowMeta: typeof data.heroShowMeta === "boolean" ? data.heroShowMeta : DEFAULT_STOREFRONT_SETTINGS.heroShowMeta,
		heroShowDescription: typeof data.heroShowDescription === "boolean" ? data.heroShowDescription : DEFAULT_STOREFRONT_SETTINGS.heroShowDescription,
		carouselBookIds: Array.isArray(data.carouselBookIds) ? data.carouselBookIds.map((id) => String(id ?? "").trim()).filter(Boolean).slice(0, 10) : DEFAULT_STOREFRONT_SETTINGS.carouselBookIds,
		homeCategoryOrder: Array.isArray(data.homeCategoryOrder) ? Array.from(new Set(data.homeCategoryOrder.map((cat) => String(cat ?? "").trim().slice(0, 80)).filter(Boolean))).slice(0, 25) : DEFAULT_STOREFRONT_SETTINGS.homeCategoryOrder,
		homeNewsletterEnabled: typeof data.homeNewsletterEnabled === "boolean" ? data.homeNewsletterEnabled : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterEnabled,
		homeNewsletterEyebrow: typeof data.homeNewsletterEyebrow === "string" ? data.homeNewsletterEyebrow.slice(0, 80) : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterEyebrow,
		homeNewsletterTitle: typeof data.homeNewsletterTitle === "string" ? data.homeNewsletterTitle.slice(0, 160) : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterTitle,
		homeNewsletterDescription: typeof data.homeNewsletterDescription === "string" ? data.homeNewsletterDescription.slice(0, 400) : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterDescription,
		homeNewsletterCtaLabel: typeof data.homeNewsletterCtaLabel === "string" && data.homeNewsletterCtaLabel.trim() ? data.homeNewsletterCtaLabel.slice(0, 60) : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterCtaLabel,
		homeNewsletterNewsId: typeof data.homeNewsletterNewsId === "string" ? data.homeNewsletterNewsId.trim().slice(0, 128) : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterNewsId,
		homeNewsletterPosition: parseHomeNewsletterPosition(data.homeNewsletterPosition),
		footerBrandTitle: typeof data.footerBrandTitle === "string" ? data.footerBrandTitle.slice(0, 80) : DEFAULT_STOREFRONT_SETTINGS.footerBrandTitle,
		footerTagline: typeof data.footerTagline === "string" ? data.footerTagline.slice(0, 200) : DEFAULT_STOREFRONT_SETTINGS.footerTagline,
		footerShowNav: typeof data.footerShowNav === "boolean" ? data.footerShowNav : DEFAULT_STOREFRONT_SETTINGS.footerShowNav,
		footerNavLinks: mapFooterNavLinks(data.footerNavLinks) ?? DEFAULT_FOOTER_NAV_LINKS.map((item) => ({ ...item })),
		footerShowColumns: typeof data.footerShowColumns === "boolean" ? data.footerShowColumns : DEFAULT_STOREFRONT_SETTINGS.footerShowColumns,
		footerColumns: mapFooterColumns(data.footerColumns) ?? DEFAULT_FOOTER_COLUMNS.map((item) => ({ ...item })),
		footerShowSocial: typeof data.footerShowSocial === "boolean" ? data.footerShowSocial : DEFAULT_STOREFRONT_SETTINGS.footerShowSocial,
		footerCopyright: typeof data.footerCopyright === "string" ? data.footerCopyright.slice(0, 160) : DEFAULT_STOREFRONT_SETTINGS.footerCopyright,
		termsEnabled: typeof data.termsEnabled === "boolean" ? data.termsEnabled : DEFAULT_STOREFRONT_SETTINGS.termsEnabled,
		termsRequiredForNewUsers: typeof data.termsRequiredForNewUsers === "boolean" ? data.termsRequiredForNewUsers : DEFAULT_STOREFRONT_SETTINGS.termsRequiredForNewUsers,
		termsTitle: typeof data.termsTitle === "string" && data.termsTitle.trim() ? data.termsTitle.slice(0, 160) : DEFAULT_STOREFRONT_SETTINGS.termsTitle,
		termsContent: typeof data.termsContent === "string" && data.termsContent.trim() ? data.termsContent.slice(0, 15e3) : DEFAULT_STOREFRONT_SETTINGS.termsContent,
		termsVersion: typeof data.termsVersion === "number" && Number.isInteger(data.termsVersion) && data.termsVersion >= 1 ? Math.min(1e4, data.termsVersion) : DEFAULT_STOREFRONT_SETTINGS.termsVersion,
		termsUpdatedDate: typeof data.termsUpdatedDate === "string" && data.termsUpdatedDate.trim() ? data.termsUpdatedDate.slice(0, 40) : DEFAULT_STOREFRONT_SETTINGS.termsUpdatedDate,
		updatedAt: coerceIsoTimestamp(data.updatedAt)
	};
}
// server/firestoreRest.ts
function readFirebaseConfig() {
	try {
		const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
		if (!fs.existsSync(configPath)) return null;
		const raw = fs.readFileSync(configPath, "utf-8");
		const parsed = JSON.parse(raw);
		if (!parsed.projectId || parsed.projectId === "remixed-project-id" || parsed.firestoreDatabaseId === "remixed-firestore-database-id") return null;
		return parsed;
	} catch {
		return null;
	}
}
function decodeFirestoreValue(value) {
	if (!value || typeof value !== "object") return void 0;
	if ("nullValue" in value) return null;
	if ("booleanValue" in value) return Boolean(value.booleanValue);
	if ("integerValue" in value) return Number(value.integerValue);
	if ("doubleValue" in value) return Number(value.doubleValue);
	if ("timestampValue" in value) return value.timestampValue;
	if ("stringValue" in value) return value.stringValue;
	if ("arrayValue" in value) return (value.arrayValue?.values ?? []).map((item) => decodeFirestoreValue(item));
	if ("mapValue" in value) return decodeFirestoreFields(value.mapValue?.fields);
}
function decodeFirestoreFields(fields) {
	if (!fields) return {};
	const result = {};
	for (const [key, val] of Object.entries(fields)) {
		const decoded = decodeFirestoreValue(val);
		if (decoded !== void 0) result[key] = decoded;
	}
	return result;
}
function extractDocId(name) {
	if (!name) return "";
	const parts = name.split("/");
	return parts[parts.length - 1] || "";
}
async function fetchJsonWithTimeout(url, init, timeoutMs = 3500) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		return await fetch(url, {
			...init,
			signal: controller.signal
		});
	} finally {
		clearTimeout(timer);
	}
}
async function fetchPublicSettingsRest(baseUrl, apiKeyQuery) {
	try {
		const res = await fetchJsonWithTimeout(`${baseUrl}/documents/settings/storefront${apiKeyQuery}`, { method: "GET" });
		if (!res.ok) return {
			settings: DEFAULT_STOREFRONT_SETTINGS,
			loaded: res.status === 404
		};
		const doc = await res.json();
		if (!doc.fields) return {
			settings: DEFAULT_STOREFRONT_SETTINGS,
			loaded: true
		};
		return {
			settings: mapStorefrontSettingsData(decodeFirestoreFields(doc.fields)),
			loaded: true
		};
	} catch {
		return {
			settings: DEFAULT_STOREFRONT_SETTINGS,
			loaded: false
		};
	}
}
async function fetchPublicProductsRest(baseUrl, apiKeyQuery) {
	try {
		const res = await fetchJsonWithTimeout(`${baseUrl}/documents:runQuery${apiKeyQuery}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ structuredQuery: {
				from: [{ collectionId: "products" }],
				where: { fieldFilter: {
					field: { fieldPath: "isActive" },
					op: "EQUAL",
					value: { booleanValue: true }
				} },
				limit: 50
			} })
		});
		if (!res.ok) return [];
		const rows = await res.json();
		if (!Array.isArray(rows)) return [];
		return rows.filter((row) => Boolean(row.document?.fields)).map((row) => {
			const doc = row.document;
			return mapProductDoc(extractDocId(doc.name), decodeFirestoreFields(doc.fields));
		});
	} catch {
		return [];
	}
}
async function fetchPublicNewsRest(baseUrl, apiKeyQuery) {
	try {
		const res = await fetchJsonWithTimeout(`${baseUrl}/documents:runQuery${apiKeyQuery}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ structuredQuery: {
				from: [{ collectionId: "news" }],
				where: { fieldFilter: {
					field: { fieldPath: "isPublished" },
					op: "EQUAL",
					value: { booleanValue: true }
				} },
				limit: 30
			} })
		});
		if (!res.ok) return [];
		const rows = await res.json();
		if (!Array.isArray(rows)) return [];
		return rows.filter((row) => Boolean(row.document?.fields)).map((row) => {
			const doc = row.document;
			return mapNewsDoc(extractDocId(doc.name), decodeFirestoreFields(doc.fields));
		}).sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
	} catch {
		return [];
	}
}
async function fetchSsrStorefrontData() {
	const ssrYear = (/* @__PURE__ */ new Date()).getFullYear();
	const config = readFirebaseConfig();
	if (!config) return {
		products: [],
		hasCloudProducts: false,
		news: [],
		hasCloudNews: false,
		settings: DEFAULT_STOREFRONT_SETTINGS,
		settingsLoaded: true,
		ssrYear
	};
	const databaseId = config.firestoreDatabaseId || "(default)";
	const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}/databases/${encodeURIComponent(databaseId)}`;
	const apiKeyQuery = config.apiKey ? `?key=${encodeURIComponent(config.apiKey)}` : "";
	const [settingsResult, products, news] = await Promise.all([
		fetchPublicSettingsRest(baseUrl, apiKeyQuery),
		fetchPublicProductsRest(baseUrl, apiKeyQuery),
		fetchPublicNewsRest(baseUrl, apiKeyQuery)
	]);
	return {
		products,
		hasCloudProducts: products.length > 0,
		news,
		hasCloudNews: news.length > 0,
		settings: settingsResult.settings,
		settingsLoaded: settingsResult.loaded,
		ssrYear
	};
}
var ALLOWED_MEDIA_CONTENT_TYPES = /* @__PURE__ */ new Set([
	"image/jpeg",
	"image/png",
	"image/webp",
	"image/avif",
	"image/gif"
]);
async function fetchMediaAssetRest(mediaId) {
	if (!/^[a-zA-Z0-9_-]{1,128}$/.test(mediaId)) return null;
	const config = readFirebaseConfig();
	if (!config) return null;
	const databaseId = config.firestoreDatabaseId || "(default)";
	const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}/databases/${encodeURIComponent(databaseId)}`;
	const apiKeyQuery = config.apiKey ? `?key=${encodeURIComponent(config.apiKey)}` : "";
	try {
		const res = await fetchJsonWithTimeout(`${baseUrl}/documents/media/${encodeURIComponent(mediaId)}${apiKeyQuery}`, { method: "GET" }, 6e3);
		if (!res.ok) return null;
		const doc = await res.json();
		if (!doc.fields) return null;
		const data = decodeFirestoreFields(doc.fields);
		const contentType = typeof data.contentType === "string" ? data.contentType.toLowerCase() : "";
		const dataBase64 = typeof data.dataBase64 === "string" ? data.dataBase64 : "";
		if (!ALLOWED_MEDIA_CONTENT_TYPES.has(contentType) || !dataBase64) return null;
		const buffer = Buffer.from(dataBase64, "base64");
		if (buffer.length === 0) return null;
		return {
			contentType,
			buffer
		};
	} catch {
		return null;
	}
}
// src/utils/socialLinks.ts
var SOCIAL_PLATFORMS = [
	{
		id: "instagram",
		label: "Instagram",
		enabledKey: "instagramEnabled",
		urlKey: "instagramUrl",
		placeholder: "https://instagram.com/h1publishing"
	},
	{
		id: "twitter",
		label: "X / Twitter",
		enabledKey: "twitterEnabled",
		urlKey: "twitterUrl",
		placeholder: "https://x.com/h1publishing"
	},
	{
		id: "youtube",
		label: "YouTube",
		enabledKey: "youtubeEnabled",
		urlKey: "youtubeUrl",
		placeholder: "https://youtube.com/@h1publishing"
	},
	{
		id: "facebook",
		label: "Facebook",
		enabledKey: "facebookEnabled",
		urlKey: "facebookUrl",
		placeholder: "https://facebook.com/h1publishing"
	},
	{
		id: "linkedin",
		label: "LinkedIn",
		enabledKey: "linkedinEnabled",
		urlKey: "linkedinUrl",
		placeholder: "https://linkedin.com/company/h1publishing"
	},
	{
		id: "threads",
		label: "Threads",
		enabledKey: "threadsEnabled",
		urlKey: "threadsUrl",
		placeholder: "https://threads.net/@h1publishing"
	},
	{
		id: "tiktok",
		label: "TikTok",
		enabledKey: "tiktokEnabled",
		urlKey: "tiktokUrl",
		placeholder: "https://tiktok.com/@h1publishing"
	},
	{
		id: "pinterest",
		label: "Pinterest",
		enabledKey: "pinterestEnabled",
		urlKey: "pinterestUrl",
		placeholder: "https://pinterest.com/h1publishing"
	},
	{
		id: "mastodon",
		label: "Mastodon",
		enabledKey: "mastodonEnabled",
		urlKey: "mastodonUrl",
		placeholder: "https://mastodon.social/@h1publishing"
	}
];
function getActiveSocialLinks(settings) {
	if (!settings) return [];
	const active = [];
	for (const platform of SOCIAL_PLATFORMS) {
		const isEnabled = Boolean(settings[platform.enabledKey]);
		const rawUrl = String(settings[platform.urlKey] ?? "").trim();
		if (isEnabled && /^https?:\/\//i.test(rawUrl)) active.push({
			id: platform.id,
			label: platform.label,
			url: rawUrl
		});
	}
	return active;
}
// src/components/SocialLinksRow.tsx
function SocialIcon({ id }) {
	switch (id) {
		case "instagram": return /* @__PURE__ */ jsx(Instagram, {
			className: "w-4 h-4 shrink-0",
			strokeWidth: 1.75
		});
		case "twitter": return /* @__PURE__ */ jsx("svg", {
			viewBox: "0 0 24 24",
			className: "w-3.5 h-3.5 fill-current shrink-0",
			"aria-hidden": "true",
			children: /* @__PURE__ */ jsx("path", { d: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" })
		});
		case "youtube": return /* @__PURE__ */ jsx(Youtube, {
			className: "w-4 h-4 shrink-0",
			strokeWidth: 1.75
		});
		case "facebook": return /* @__PURE__ */ jsx(Facebook, {
			className: "w-4 h-4 shrink-0",
			strokeWidth: 1.75
		});
		case "linkedin": return /* @__PURE__ */ jsx(Linkedin, {
			className: "w-4 h-4 shrink-0",
			strokeWidth: 1.75
		});
		default: return /* @__PURE__ */ jsx(Globe, {
			className: "w-4 h-4 shrink-0",
			strokeWidth: 1.75
		});
	}
}
var SocialLinksRow = ({ settings, className = "flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-[#5A5751]", itemClassName = "inline-flex items-center gap-1.5 hover:text-[#161615] transition-colors", prefixLabel, emptyFallback = null }) => {
	const links = getActiveSocialLinks(settings);
	if (links.length === 0) return /* @__PURE__ */ jsx(Fragment, { children: emptyFallback });
	return /* @__PURE__ */ jsxs("div", {
		className,
		children: [prefixLabel && /* @__PURE__ */ jsx("span", {
			className: "text-[#736E65] font-medium",
			children: prefixLabel
		}), links.map((link) => /* @__PURE__ */ jsxs("a", {
			href: link.url,
			target: "_blank",
			rel: "noopener noreferrer",
			"aria-label": `h1 Publishing on ${link.label}`,
			className: itemClassName,
			children: [/* @__PURE__ */ jsx(SocialIcon, { id: link.id }), /* @__PURE__ */ jsx("span", { children: link.label })]
		}, link.id))]
	});
};
// src/components/AboutPage.tsx
var PRINCIPLES = [
	{
		icon: BookOpen,
		title: "Built to Stay Open & Endure",
		detail: "Every h1 Publishing hardcover is bound with Smyth-sewn thread signatures so spreads open flat on a studio table without cracking the spine."
	},
	{
		icon: Layers,
		title: "Uncoated Archival Stock",
		detail: "We print exclusively on acid-free 120gsm Munken and cotton papers chosen for tactile warmth, deep shadow density, and long-term preservation."
	},
	{
		icon: Compass,
		title: "Global Bookseller Partnerships",
		detail: "Our monographs and literary essays are distributed through major international booksellers and independent literary shops worldwide."
	}
];
var AboutPage = ({ storefrontSettings, onNavigate }) => {
	const displayEmail = sanitizeContactEmail(storefrontSettings.contactEmail) || "press@h1publishing.com";
	const activeSocials = getActiveSocialLinks(storefrontSettings);
	return /* @__PURE__ */ jsxs("main", {
		className: "flex-1",
		children: [/* @__PURE__ */ jsx("section", {
			className: "max-w-[1280px] mx-auto px-3.5 sm:px-8 pt-8 sm:pt-12 pb-10 border-b border-[#E5E1D8]",
			children: /* @__PURE__ */ jsxs("div", {
				className: "grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "lg:col-span-6 space-y-5",
					children: [
						/* @__PURE__ */ jsx("p", {
							className: "text-xs font-mono text-[#736E65]",
							children: "h1publishing.com/about"
						}),
						/* @__PURE__ */ jsx("h1", {
							className: "font-serif text-3xl sm:text-5xl font-semibold text-[#161615] leading-[1.08] tracking-tight",
							children: "An Independent Press for Architecture, Craft & Quiet Letters"
						}),
						/* @__PURE__ */ jsx("p", {
							className: "text-base sm:text-lg text-[#45423D] leading-relaxed",
							children: "Founded as an independent monograph house, h1 Publishing pairs measured editorial prose with physical bookmaking designed to outlast fleeting print cycles."
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap items-center gap-3 pt-2",
							children: [/* @__PURE__ */ jsxs("button", {
								type: "button",
								onClick: () => onNavigate("books"),
								className: "inline-flex items-center gap-2 px-5 h-11 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors cursor-pointer",
								children: [/* @__PURE__ */ jsx("span", { children: "Browse All Editions" }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-4 h-4" })]
							}), /* @__PURE__ */ jsxs("button", {
								type: "button",
								onClick: () => onNavigate("contact"),
								className: "inline-flex items-center gap-2 px-5 h-11 text-sm font-medium border border-[#D8D3C8] bg-white hover:bg-[#F3F1EC] text-[#161615] rounded-lg transition-colors cursor-pointer",
								children: [/* @__PURE__ */ jsx(Users, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: "Authors & Contact" })]
							})]
						})
					]
				}), /* @__PURE__ */ jsx("div", {
					className: "lg:col-span-6",
					children: /* @__PURE__ */ jsx("div", {
						className: "aspect-[16/11] w-full overflow-hidden rounded-xl border border-[#E5E1D8] bg-[#F3F1EC]",
						children: /* @__PURE__ */ jsx("img", {
							src: "/src/assets/images/promo_autumn_press_1796549210498.jpg",
							alt: "h1 Publishing linen-bound monographs stacked on a studio desk",
							referrerPolicy: "no-referrer",
							className: "w-full h-full object-cover"
						})
					})
				})]
			})
		}), /* @__PURE__ */ jsxs("section", {
			className: "max-w-[1280px] mx-auto px-3.5 sm:px-8 py-10 sm:py-14 space-y-10",
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start",
					children: [/* @__PURE__ */ jsxs("div", {
						className: "lg:col-span-7 space-y-5 text-[15px] sm:text-base leading-relaxed text-[#45423D]",
						children: [
							/* @__PURE__ */ jsx("h2", {
								className: "font-serif text-2xl sm:text-3xl font-semibold text-[#161615]",
								children: "Our Editorial Practice"
							}),
							/* @__PURE__ */ jsx("p", { children: "h1 Publishing releases a focused list of monographs, botanical field studies, critical essays, and coastal fiction each year. Rather than rushing seasonal titles to press, our editors spend months alongside architects, naturalists, and typographers calibrating plates, marginalia, and paper weights." }),
							/* @__PURE__ */ jsx("p", { children: "Every volume carries a verifiable ISBN colophon and is archived with complete edition notes—making each monograph clear to reference across architectural libraries, studios, and independent literary bookshops." })
						]
					}), /* @__PURE__ */ jsx("div", {
						className: "lg:col-span-5",
						children: /* @__PURE__ */ jsx("div", {
							className: "aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E5E1D8] bg-[#F3F1EC]",
							children: /* @__PURE__ */ jsx("img", {
								src: "/src/assets/images/promo_literary_essays_1796549210244.jpg",
								alt: "Open architectural essay book spread showing crisp serif typography",
								referrerPolicy: "no-referrer",
								className: "w-full h-full object-cover"
							})
						})
					})]
				}),
				/* @__PURE__ */ jsx("div", {
					className: "grid grid-cols-1 md:grid-cols-3 gap-6 pt-4",
					children: PRINCIPLES.map((item) => {
						const Icon = item.icon;
						return /* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E1D8] rounded-xl p-6 space-y-3",
							children: [
								/* @__PURE__ */ jsx(Icon, {
									className: "w-5 h-5 text-[#B83B28]",
									strokeWidth: 1.75
								}),
								/* @__PURE__ */ jsx("h3", {
									className: "font-serif text-xl font-semibold text-[#161615]",
									children: item.title
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-sm text-[#5A5751] leading-relaxed",
									children: item.detail
								})
							]
						}, item.title);
					})
				}),
				/* @__PURE__ */ jsxs("section", {
					"aria-label": "Contact Information",
					className: "bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-6",
					children: [/* @__PURE__ */ jsxs("div", {
						className: "flex flex-col lg:flex-row lg:items-center justify-between gap-6",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "space-y-2 max-w-2xl",
							children: [
								/* @__PURE__ */ jsx("p", {
									className: "text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium",
									children: "Contact h1 Publishing"
								}),
								/* @__PURE__ */ jsx("h2", {
									className: "font-serif text-2xl sm:text-3xl font-semibold text-[#161615]",
									children: "Press, Rights & Editorial Inquiries"
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-sm text-[#5A5751] leading-relaxed",
									children: "For press review copies, foreign translation rights, archival stockist requests, or monograph proposals, write directly to our editorial desk or follow our dispatches."
								})
							]
						}), /* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap items-center gap-3 shrink-0",
							children: [/* @__PURE__ */ jsxs("a", {
								href: `mailto:${displayEmail}`,
								className: "inline-flex items-center gap-2 px-5 h-11 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors whitespace-nowrap",
								children: [/* @__PURE__ */ jsx(Mail, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: displayEmail })]
							}), /* @__PURE__ */ jsxs("button", {
								type: "button",
								onClick: () => onNavigate("contact"),
								className: "inline-flex items-center gap-2 px-4 h-11 text-sm font-medium bg-white border border-[#D8D3C8] hover:border-[#161615] text-[#161615] rounded-lg transition-colors whitespace-nowrap cursor-pointer",
								children: [/* @__PURE__ */ jsx("span", { children: "Contact & Authors Page" }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-4 h-4" })]
							})]
						})]
					}), activeSocials.length > 0 && /* @__PURE__ */ jsx("div", {
						className: "pt-5 border-t border-[#E1DDD3]",
						children: /* @__PURE__ */ jsx(SocialLinksRow, {
							settings: storefrontSettings,
							prefixLabel: "Follow the Press:",
							className: "flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-[#45423D]"
						})
					})]
				})
			]
		})]
	});
};
var firebase_applet_config_default = {
	projectId: "prime-builder-jhnbb",
	appId: "1:547587703416:web:eb5dc49462f2759b6da38d",
	apiKey: "AIzaSyA2PbBGGXwosiFlWyD6SFAejCUC12EHQe0",
	authDomain: "prime-builder-jhnbb.firebaseapp.com",
	firestoreDatabaseId: "ai-studio-df0c3def-bfe1-48da-8b3b-71aadfe0b0a8",
	storageBucket: "prime-builder-jhnbb.firebasestorage.app",
	messagingSenderId: "547587703416",
	measurementId: "",
	oAuthClientId: "547587703416-m7lc4qko45hn8q8saavle61la11c6d9i.apps.googleusercontent.com",
	recaptchaSiteKey: ""
};
// src/lib/firebase.ts
var app = initializeApp(firebase_applet_config_default);
var db = getFirestore(app, firebase_applet_config_default.firestoreDatabaseId);
var auth = getAuth(app);
var googleProvider = new GoogleAuthProvider();
var ALLOWED_IMAGE_MIME_TYPES = {
	"image/jpeg": "jpg",
	"image/png": "png",
	"image/webp": "webp",
	"image/avif": "avif",
	"image/gif": "gif"
};
var MAX_RAW_UPLOAD_BYTES = 20971520;
var MAX_STORED_IMAGE_BYTES = 675840;
var MAX_STORED_BASE64_LENGTH = 92e4;
function uint8ArrayToBase64(bytes) {
	const chunkSize = 32768;
	let binary = "";
	for (let i = 0; i < bytes.length; i += chunkSize) {
		const slice = bytes.subarray(i, i + chunkSize);
		binary += String.fromCharCode(...slice);
	}
	return btoa(binary);
}
function loadHtmlImageFromFile(file) {
	return new Promise((resolve, reject) => {
		const objectUrl = URL.createObjectURL(file);
		const img = new Image();
		img.onload = () => {
			URL.revokeObjectURL(objectUrl);
			resolve(img);
		};
		img.onerror = () => {
			URL.revokeObjectURL(objectUrl);
			reject(/* @__PURE__ */ new Error("Could not decode the selected image file."));
		};
		img.src = objectUrl;
	});
}
function canvasToBlobAsync(canvas, mimeType, quality) {
	return new Promise((resolve) => {
		canvas.toBlob((blob) => resolve(blob), mimeType, quality);
	});
}
async function prepareOptimizedMediaPayload(file) {
	const normalizedMime = file.type.toLowerCase();
	if (!(normalizedMime in ALLOWED_IMAGE_MIME_TYPES)) throw new Error("Please choose a valid raster image file (JPG, PNG, WebP, AVIF, or GIF).");
	if (file.size <= 0 || file.size > MAX_RAW_UPLOAD_BYTES) throw new Error("Image file must be non-empty and 20 MB or smaller.");
	if (normalizedMime === "image/gif") {
		if (file.size > MAX_STORED_IMAGE_BYTES) throw new Error("Animated GIF files must be 660 KB or smaller.");
		const bytes = new Uint8Array(await file.arrayBuffer());
		return {
			contentType: "image/gif",
			dataBase64: uint8ArrayToBase64(bytes),
			byteSize: bytes.byteLength
		};
	}
	if (file.size <= MAX_STORED_IMAGE_BYTES) {
		const bytes = new Uint8Array(await file.arrayBuffer());
		const dataBase64 = uint8ArrayToBase64(bytes);
		if (dataBase64.length <= MAX_STORED_BASE64_LENGTH) return {
			contentType: normalizedMime,
			dataBase64,
			byteSize: bytes.byteLength
		};
	}
	const img = await loadHtmlImageFromFile(file);
	const srcWidth = img.naturalWidth || img.width || 1200;
	const srcHeight = img.naturalHeight || img.height || 1600;
	const maxDimSteps = [
		2e3,
		1600,
		1280,
		1024,
		820
	];
	const qualitySteps = [
		.9,
		.82,
		.72,
		.62,
		.5
	];
	const outputMimes = ["image/webp", "image/jpeg"];
	for (const maxEdge of maxDimSteps) {
		const scale = Math.min(1, maxEdge / Math.max(srcWidth, srcHeight));
		const targetWidth = Math.max(1, Math.round(srcWidth * scale));
		const targetHeight = Math.max(1, Math.round(srcHeight * scale));
		const canvas = document.createElement("canvas");
		canvas.width = targetWidth;
		canvas.height = targetHeight;
		const ctx = canvas.getContext("2d");
		if (!ctx) throw new Error("Browser canvas is unavailable for image optimization.");
		ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
		for (const mime of outputMimes) for (const quality of qualitySteps) {
			const blob = await canvasToBlobAsync(canvas, mime, quality);
			if (!blob) continue;
			const resolvedMime = blob.type.toLowerCase();
			if (!(resolvedMime in ALLOWED_IMAGE_MIME_TYPES)) continue;
			if (blob.size <= MAX_STORED_IMAGE_BYTES) {
				const bytes = new Uint8Array(await blob.arrayBuffer());
				const dataBase64 = uint8ArrayToBase64(bytes);
				if (dataBase64.length <= MAX_STORED_BASE64_LENGTH) return {
					contentType: resolvedMime,
					dataBase64,
					byteSize: bytes.byteLength
				};
			}
		}
	}
	throw new Error("Image remains too large after optimization. Please choose a smaller image file.");
}
async function uploadBookCoverImage(file) {
	const currentUser = auth.currentUser;
	if (!currentUser || !currentUser.emailVerified) throw new Error("Please sign in with a verified Admin account before uploading images.");
	const { contentType, dataBase64, byteSize } = await prepareOptimizedMediaPayload(file);
	const ext = ALLOWED_IMAGE_MIME_TYPES[contentType] || "webp";
	const baseStem = file.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "media";
	const cleanFileName = `${baseStem}.${ext}`.slice(0, 120);
	const mediaId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${baseStem}`.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 96);
	try {
		await setDoc(doc(db, "media", mediaId), {
			contentType,
			dataBase64,
			fileName: cleanFileName,
			byteSize,
			uploadedBy: currentUser.uid,
			createdAt: serverTimestamp()
		});
		return `/media/${mediaId}`;
	} catch (err) {
		handleFirestoreError(err, "create", `media/${mediaId}`);
	}
}
var BOOTSTRAPPED_ADMIN_EMAILS = ["kevin.santhosh@gmail.com", "thomas.santhosh@gmail.com"];
function isBootstrappedAdminEmail(email) {
	if (!email) return false;
	return BOOTSTRAPPED_ADMIN_EMAILS.includes(email.toLowerCase());
}
var OperationType = /* @__PURE__ */ function(OperationType) {
	OperationType["CREATE"] = "create";
	OperationType["UPDATE"] = "update";
	OperationType["DELETE"] = "delete";
	OperationType["LIST"] = "list";
	OperationType["GET"] = "get";
	OperationType["WRITE"] = "write";
	return OperationType;
}({});
function handleFirestoreError(error, operationType, path) {
	const errInfo = {
		error: error instanceof Error ? error.message : String(error),
		authInfo: {
			userId: auth.currentUser?.uid ?? null,
			email: auth.currentUser?.email ?? null,
			emailVerified: auth.currentUser?.emailVerified ?? null,
			isAnonymous: auth.currentUser?.isAnonymous ?? null,
			tenantId: auth.currentUser?.tenantId ?? null,
			providerInfo: auth.currentUser?.providerData?.map((provider) => ({
				providerId: provider.providerId,
				email: provider.email
			})) || []
		},
		operationType,
		path
	};
	console.error("Firestore Error: ", JSON.stringify(errInfo));
	throw new Error(JSON.stringify(errInfo));
}
async function testConnection() {
	try {
		await getDocFromServer(doc(db, "test", "connection"));
	} catch (error) {
		if (error instanceof Error && error.message.includes("the client is offline")) console.error("Please check your Firebase configuration.");
	}
}
if (typeof window !== "undefined") testConnection();
// src/services/firestoreService.ts
function toIsoString(val) {
	if (val instanceof Timestamp) return val.toDate().toISOString();
	return coerceIsoTimestamp(val);
}
function mapUserDoc(uid, data) {
	return {
		uid,
		fullName: String(data.fullName ?? ""),
		email: String(data.email ?? ""),
		phone: typeof data.phone === "string" ? data.phone : void 0,
		shippingAddress: typeof data.shippingAddress === "string" ? data.shippingAddress : void 0,
		city: typeof data.city === "string" ? data.city : void 0,
		postalCode: typeof data.postalCode === "string" ? data.postalCode : void 0,
		role: "customer",
		termsAccepted: typeof data.termsAccepted === "boolean" ? data.termsAccepted : void 0,
		termsAcceptedVersion: typeof data.termsAcceptedVersion === "number" ? data.termsAcceptedVersion : void 0,
		termsAcceptedAt: toIsoString(data.termsAcceptedAt),
		createdAt: toIsoString(data.createdAt),
		updatedAt: toIsoString(data.updatedAt)
	};
}
async function syncUserAccountFromGoogle(user, options) {
	if (!user.uid || !user.email || !user.emailVerified) return null;
	const path = `users/${user.uid}`;
	const docRef = doc(db, "users", user.uid);
	const extractedName = (user.displayName?.trim() || user.email.split("@")[0] || "Reader").slice(0, 120);
	const extractedEmail = user.email.trim().slice(0, 160);
	try {
		const snap = await getDoc(docRef);
		if (!snap.exists()) {
			if (options?.skipAutoCreateIfMissing) return null;
			await setDoc(docRef, {
				uid: user.uid,
				fullName: extractedName,
				email: extractedEmail,
				role: "customer",
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp()
			});
			return {
				uid: user.uid,
				fullName: extractedName,
				email: extractedEmail,
				role: "customer",
				createdAt: (/* @__PURE__ */ new Date()).toISOString(),
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		}
		const existingAccount = mapUserDoc(user.uid, snap.data());
		if (!existingAccount.fullName && extractedName && existingAccount.termsAccepted !== false) {
			await updateDoc(docRef, {
				fullName: extractedName,
				updatedAt: serverTimestamp()
			});
			return {
				...existingAccount,
				fullName: extractedName
			};
		}
		return existingAccount;
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, path);
	}
}
async function acceptUserTermsAndSyncProfile(user, termsVersion) {
	if (!user.uid || !user.email || !user.emailVerified) throw new Error("Verified Google sign-in is required to accept Terms & Conditions.");
	const safeVersion = Math.max(1, Math.min(1e4, Math.round(termsVersion) || 1));
	const path = `users/${user.uid}`;
	const docRef = doc(db, "users", user.uid);
	const extractedName = (user.displayName?.trim() || user.email.split("@")[0] || "Reader").slice(0, 120);
	const extractedEmail = user.email.trim().slice(0, 160);
	try {
		const snap = await getDoc(docRef);
		if (!snap.exists()) {
			await setDoc(docRef, {
				uid: user.uid,
				fullName: extractedName,
				email: extractedEmail,
				role: "customer",
				termsAccepted: true,
				termsAcceptedVersion: safeVersion,
				termsAcceptedAt: serverTimestamp(),
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp()
			});
			return {
				uid: user.uid,
				fullName: extractedName,
				email: extractedEmail,
				role: "customer",
				termsAccepted: true,
				termsAcceptedVersion: safeVersion,
				termsAcceptedAt: (/* @__PURE__ */ new Date()).toISOString(),
				createdAt: (/* @__PURE__ */ new Date()).toISOString(),
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		}
		const existingAccount = mapUserDoc(user.uid, snap.data());
		const nextVersion = Math.max(safeVersion, existingAccount.termsAcceptedVersion ?? 1);
		const resolvedFullName = (existingAccount.fullName || extractedName).slice(0, 120);
		await updateDoc(docRef, {
			fullName: resolvedFullName,
			termsAccepted: true,
			termsAcceptedVersion: nextVersion,
			termsAcceptedAt: serverTimestamp(),
			updatedAt: serverTimestamp()
		});
		return {
			...existingAccount,
			fullName: resolvedFullName,
			termsAccepted: true,
			termsAcceptedVersion: nextVersion,
			termsAcceptedAt: (/* @__PURE__ */ new Date()).toISOString(),
			updatedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, path);
	}
}
async function updateUserAccountDetails(uid, details) {
	const path = `users/${uid}`;
	const payload = {
		fullName: details.fullName.trim().slice(0, 120),
		updatedAt: serverTimestamp()
	};
	if (details.phone !== void 0) payload.phone = details.phone.trim().slice(0, 40);
	if (details.shippingAddress !== void 0) payload.shippingAddress = details.shippingAddress.trim().slice(0, 300);
	if (details.city !== void 0) payload.city = details.city.trim().slice(0, 100);
	if (details.postalCode !== void 0) payload.postalCode = details.postalCode.trim().slice(0, 24);
	try {
		await updateDoc(doc(db, "users", uid), payload);
	} catch (error) {
		handleFirestoreError(error, OperationType.UPDATE, path);
	}
}
async function checkIsAdmin(uid, email, emailVerified) {
	if (!uid || !emailVerified) return false;
	if (isBootstrappedAdminEmail(email)) return true;
	const path = `admins/${uid}`;
	try {
		return (await getDoc(doc(db, "admins", uid))).exists();
	} catch (error) {
		handleFirestoreError(error, OperationType.GET, path);
	}
}
async function fetchAllUsersAdmin() {
	const path = "users";
	try {
		const q = query(collection(db, path), limit(50));
		return (await getDocs(q)).docs.map((d) => mapUserDoc(d.id, d.data()));
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, path);
	}
}
async function fetchAllAdmins() {
	const path = "admins";
	try {
		const q = query(collection(db, path), limit(50));
		return (await getDocs(q)).docs.map((d) => {
			const data = d.data();
			return {
				uid: d.id,
				email: String(data.email ?? ""),
				role: "admin",
				createdAt: toIsoString(data.createdAt)
			};
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, path);
	}
}
async function assignAdminRole(uid, email) {
	const path = `admins/${uid}`;
	try {
		await setDoc(doc(db, "admins", uid), {
			email: email.trim().slice(0, 160),
			role: "admin",
			createdAt: serverTimestamp()
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.CREATE, path);
	}
}
async function revokeAdminRole(uid) {
	const path = `admins/${uid}`;
	try {
		await deleteDoc(doc(db, "admins", uid));
	} catch (error) {
		handleFirestoreError(error, OperationType.DELETE, path);
	}
}
async function fetchPublicProducts() {
	const path = "products";
	try {
		const q = query(collection(db, path), where("isActive", "==", true), limit(50));
		return (await getDocs(q)).docs.map((d) => mapProductDoc(d.id, d.data()));
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, path);
	}
}
async function fetchAllProductsAdmin() {
	const path = "products";
	try {
		const q = query(collection(db, path), limit(50));
		return (await getDocs(q)).docs.map((d) => mapProductDoc(d.id, d.data()));
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, path);
	}
}
function sanitizeId(raw) {
	const clean = raw.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
	const suffix = Math.random().toString(36).slice(2, 7);
	return clean ? `${clean}-${suffix}` : `book-${Date.now()}-${suffix}`;
}
function buildValidatedPayload(input) {
	const cleanTitle = input.title.trim().slice(0, 160);
	const cleanDescription = input.description.trim().slice(0, 3e3);
	const cleanCategory = input.category.trim().slice(0, 80);
	if (!cleanTitle) throw new Error("Book title is required.");
	if (!cleanDescription) throw new Error("Book description is required.");
	if (!cleanCategory) throw new Error("Book category is required.");
	const regularPrice = Math.max(.01, Math.min(1e5, Number(input.regularPrice) || 0));
	const offerPrice = Math.max(.01, Math.min(regularPrice, Number(input.offerPrice) || regularPrice));
	const images = input.images.map((url) => sanitizeImageUrl(url, 2e3)).filter(Boolean).slice(0, 10);
	if (images.length === 0) throw new Error("At least one valid cover or hero image URL is required.");
	const payload = {
		title: cleanTitle,
		description: cleanDescription,
		regularPrice: Number(regularPrice.toFixed(2)),
		offerPrice: Number(offerPrice.toFixed(2)),
		category: cleanCategory,
		images,
		isActive: Boolean(input.isActive)
	};
	if (input.author && input.author.trim()) payload.author = input.author.trim().slice(0, 120);
	if (input.language && input.language.trim()) payload.language = input.language.trim().slice(0, 40);
	if (input.isbn && input.isbn.trim()) payload.isbn = input.isbn.trim().slice(0, 40);
	if (input.format && input.format.trim()) payload.format = input.format.trim().slice(0, 60);
	if (input.pages !== void 0) {
		const parsedPages = Math.round(Number(input.pages));
		if (Number.isInteger(parsedPages) && parsedPages >= 1 && parsedPages <= 1e4) payload.pages = parsedPages;
	}
	if (input.publicationYear !== void 0) {
		const parsedYear = Math.round(Number(input.publicationYear));
		if (Number.isInteger(parsedYear) && parsedYear >= 1800 && parsedYear <= 2100) payload.publicationYear = parsedYear;
	}
	if (input.publisher && input.publisher.trim()) payload.publisher = input.publisher.trim().slice(0, 120);
	const cleanAmazonUrl = sanitizeExternalHttpUrl(input.amazonUrl, 600);
	if (cleanAmazonUrl) payload.amazonUrl = cleanAmazonUrl;
	const cleanSecondaryUrl = sanitizeExternalHttpUrl(input.secondaryUrl, 600);
	if (cleanSecondaryUrl) payload.secondaryUrl = cleanSecondaryUrl;
	if (input.buyLinks !== void 0) payload.buyLinks = input.buyLinks.slice(0, 6).map((item) => ({
		label: String(item.label ?? "").trim().slice(0, 80),
		url: sanitizeExternalHttpUrl(String(item.url ?? ""), 600)
	})).filter((item) => item.label.length > 0 && item.url.length > 0);
	if (input.showProductionSpecs !== void 0) payload.showProductionSpecs = Boolean(input.showProductionSpecs);
	if (input.productionSpecs !== void 0) payload.productionSpecs = input.productionSpecs.slice(0, 6).map((item) => ({
		title: String(item.title ?? "").trim().slice(0, 120),
		detail: String(item.detail ?? "").trim().slice(0, 400)
	})).filter((item) => item.title.length > 0 || item.detail.length > 0);
	if (input.heroEyebrow && input.heroEyebrow.trim()) payload.heroEyebrow = input.heroEyebrow.trim().slice(0, 160);
	if (input.heroTagline && input.heroTagline.trim()) payload.heroTagline = input.heroTagline.trim().slice(0, 240);
	if (input.heroSubtitle && input.heroSubtitle.trim()) payload.heroSubtitle = input.heroSubtitle.trim().slice(0, 150);
	if (input.heroScrim === "default" || input.heroScrim === "light" || input.heroScrim === "balanced" || input.heroScrim === "deep") payload.heroScrim = input.heroScrim;
	const cleanHeroBg = sanitizeImageUrl(input.heroBackgroundImage, 2e3);
	if (cleanHeroBg) payload.heroBackgroundImage = cleanHeroBg;
	const cleanHeroPage = sanitizeImageUrl(input.heroPageImage, 2e3);
	if (cleanHeroPage) payload.heroPageImage = cleanHeroPage;
	const cleanHeroCover = sanitizeImageUrl(input.heroCoverImage, 2e3);
	if (cleanHeroCover) payload.heroCoverImage = cleanHeroCover;
	if (input.slug) {
		const cleanSlug = sanitizeBookSlug(input.slug);
		if (cleanSlug) payload.slug = cleanSlug;
	}
	return payload;
}
async function createProduct(input) {
	const id = sanitizeId(input.slug || input.title);
	const path = `products/${id}`;
	const validated = buildValidatedPayload(input);
	const payload = {
		...validated,
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp()
	};
	try {
		await setDoc(doc(db, "products", id), payload);
		return {
			...input,
			id,
			title: String(validated.title),
			description: String(validated.description),
			category: String(validated.category),
			regularPrice: Number(validated.regularPrice),
			offerPrice: Number(validated.offerPrice),
			images: validated.images,
			slug: typeof validated.slug === "string" ? validated.slug : void 0,
			createdAt: (/* @__PURE__ */ new Date()).toISOString(),
			updatedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
	} catch (error) {
		handleFirestoreError(error, OperationType.CREATE, path);
	}
}
async function updateProduct(id, input) {
	const path = `products/${id}`;
	const docRef = doc(db, "products", id);
	const validated = buildValidatedPayload(input);
	try {
		const existingSnap = await getDoc(docRef);
		if (!existingSnap.exists()) {
			await setDoc(docRef, {
				...validated,
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp()
			});
			return;
		}
		const existingCreatedAt = existingSnap.data()?.createdAt ?? serverTimestamp();
		await setDoc(docRef, {
			...validated,
			createdAt: existingCreatedAt,
			updatedAt: serverTimestamp()
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.UPDATE, path);
	}
}
async function deleteProduct(id) {
	const path = `products/${id}`;
	try {
		await deleteDoc(doc(db, "products", id));
	} catch (error) {
		handleFirestoreError(error, OperationType.DELETE, path);
	}
}
function sanitizeSocialUrl(raw) {
	return sanitizeExternalHttpUrl(raw, 600);
}
async function fetchStorefrontSettings() {
	try {
		const snap = await getDoc(doc(db, "settings", "storefront"));
		if (!snap.exists()) return DEFAULT_STOREFRONT_SETTINGS;
		return mapStorefrontSettingsData(snap.data());
	} catch {
		return DEFAULT_STOREFRONT_SETTINGS;
	}
}
var StorefrontSaveError = class extends Error {
	constructor(message, diagnostic) {
		super(message);
		this.name = "StorefrontSaveError";
		this.diagnostic = diagnostic;
	}
};
var FOOTER_TARGET_RULES_RE = /^(home|books|authors|news|about|contact|terms|https?:\/\/.*|mailto:[^\s@<>]+@[^\s@<>]+\..*|\/|\/[^/].*)$/;
var SAFE_HTTP_URL_RE = /^https?:\/\/.*/;
var ALLOWED_STOREFRONT_KEYS = /* @__PURE__ */ new Set([
	"directBagEnabled",
	"amazonEnabled",
	"amazonLabel",
	"amazonUrlTemplate",
	"secondaryEnabled",
	"secondaryLabel",
	"secondaryUrlTemplate",
	"contactEmail",
	"instagramUrl",
	"twitterUrl",
	"youtubeUrl",
	"instagramEnabled",
	"twitterEnabled",
	"youtubeEnabled",
	"facebookEnabled",
	"facebookUrl",
	"linkedinEnabled",
	"linkedinUrl",
	"threadsEnabled",
	"threadsUrl",
	"tiktokEnabled",
	"tiktokUrl",
	"pinterestEnabled",
	"pinterestUrl",
	"mastodonEnabled",
	"mastodonUrl",
	"heroStyle",
	"heroScrim",
	"heroExploreLabel",
	"heroExploreAction",
	"heroShowAuthorBtn",
	"heroAuthorBtnLabel",
	"heroShowMoreBtn",
	"heroMoreBtnLabel",
	"heroShowMeta",
	"heroShowDescription",
	"carouselBookIds",
	"homeCategoryOrder",
	"homeNewsletterEnabled",
	"homeNewsletterEyebrow",
	"homeNewsletterTitle",
	"homeNewsletterDescription",
	"homeNewsletterCtaLabel",
	"homeNewsletterNewsId",
	"homeNewsletterPosition",
	"footerBrandTitle",
	"footerTagline",
	"footerShowNav",
	"footerNavLinks",
	"footerShowColumns",
	"footerColumns",
	"footerShowSocial",
	"footerCopyright",
	"termsEnabled",
	"termsRequiredForNewUsers",
	"termsTitle",
	"termsContent",
	"termsVersion",
	"termsUpdatedDate",
	"updatedAt"
]);
function normalizeHomeCategoryOrder(raw) {
	if (!Array.isArray(raw)) return [];
	return Array.from(new Set(raw.map((cat) => String(cat ?? "").trim().slice(0, 80)).filter(Boolean))).slice(0, 25);
}
function validateHomeCategoryOrderRule(order) {
	if (!Array.isArray(order)) return {
		field: "homeCategoryOrder",
		message: "Category order must be a list of category names."
	};
	if (order.length > 25) return {
		field: "homeCategoryOrder",
		message: "Category order supports at most 25 categories."
	};
	for (let i = 0; i < order.length; i += 1) {
		const item = order[i];
		if (typeof item !== "string" || item.length < 1 || item.length > 80) return {
			field: `homeCategoryOrder[${i}]`,
			message: `Category label #${i + 1} must be between 1 and 80 characters.`
		};
	}
	return null;
}
function validateStorefrontPayloadAgainstRules(payload) {
	const keys = Object.keys(payload);
	for (const key of keys) if (!ALLOWED_STOREFRONT_KEYS.has(key)) return {
		field: key,
		message: `Unexpected field "${key}" is not allowed by Firestore security rules.`
	};
	for (const req of [
		"directBagEnabled",
		"amazonEnabled",
		"amazonLabel",
		"amazonUrlTemplate",
		"secondaryEnabled",
		"secondaryLabel",
		"secondaryUrlTemplate",
		"updatedAt"
	]) if (!(req in payload)) return {
		field: req,
		message: `Required field "${req}" is missing.`
	};
	if (typeof payload.amazonLabel !== "string" || payload.amazonLabel.length < 1 || payload.amazonLabel.length > 80) return {
		field: "amazonLabel",
		message: "Primary retailer label must be 1–80 characters."
	};
	if (typeof payload.secondaryLabel !== "string" || payload.secondaryLabel.length < 1 || payload.secondaryLabel.length > 80) return {
		field: "secondaryLabel",
		message: "Secondary retailer label must be 1–80 characters."
	};
	if (typeof payload.amazonUrlTemplate !== "string" || payload.amazonUrlTemplate.length > 600) return {
		field: "amazonUrlTemplate",
		message: "Primary retailer URL template must be 600 characters or fewer."
	};
	if (typeof payload.secondaryUrlTemplate !== "string" || payload.secondaryUrlTemplate.length > 600) return {
		field: "secondaryUrlTemplate",
		message: "Secondary retailer URL template must be 600 characters or fewer."
	};
	for (const field of [
		"instagramUrl",
		"twitterUrl",
		"youtubeUrl",
		"facebookUrl",
		"linkedinUrl",
		"threadsUrl",
		"tiktokUrl",
		"pinterestUrl",
		"mastodonUrl"
	]) {
		const val = payload[field];
		if (val !== void 0 && val !== "") {
			if (typeof val !== "string" || val.length > 600 || !SAFE_HTTP_URL_RE.test(val)) return {
				field,
				message: `${field} must start with http:// or https:// and be 600 characters or fewer.`
			};
		}
	}
	const orderErr = validateHomeCategoryOrderRule(payload.homeCategoryOrder);
	if (orderErr) return orderErr;
	if (Array.isArray(payload.carouselBookIds)) {
		if (payload.carouselBookIds.length > 10) return {
			field: "carouselBookIds",
			message: "Hero carousel supports at most 10 books."
		};
		if (payload.carouselBookIds.length > 0) {
			const first = payload.carouselBookIds[0];
			if (typeof first !== "string" || first.length < 1 || first.length > 128) return {
				field: "carouselBookIds[0]",
				message: "First carousel book ID must be 1–128 characters."
			};
		}
	}
	if (Array.isArray(payload.footerNavLinks)) {
		if (payload.footerNavLinks.length > 10) return {
			field: "footerNavLinks",
			message: "Footer navigation supports at most 10 links."
		};
		if (payload.footerNavLinks.length > 0) {
			const first = payload.footerNavLinks[0];
			if (!first || typeof first.label !== "string" || first.label.length < 1 || first.label.length > 60) return {
				field: "footerNavLinks[0].label",
				message: "First footer link label must be 1–60 characters."
			};
			if (typeof first.target !== "string" || first.target.length < 1 || first.target.length > 300 || !FOOTER_TARGET_RULES_RE.test(first.target)) return {
				field: "footerNavLinks[0].target",
				message: `Footer link target "${String(first.target ?? "")}" does not match allowed page keys, paths, mailto:, or http(s) URLs.`
			};
		}
	}
	if (Array.isArray(payload.footerColumns)) {
		if (payload.footerColumns.length > 4) return {
			field: "footerColumns",
			message: "Footer supports at most 4 editorial columns."
		};
		if (payload.footerColumns.length > 0) {
			const first = payload.footerColumns[0];
			if (!first || typeof first.heading !== "string" || first.heading.length > 80 || typeof first.body !== "string" || first.body.length > 400) return {
				field: "footerColumns[0]",
				message: "First footer column heading must be ≤ 80 chars and body ≤ 400 chars."
			};
		}
	}
	if (typeof payload.termsTitle !== "string" || payload.termsTitle.length < 1 || payload.termsTitle.length > 160) return {
		field: "termsTitle",
		message: "Terms title must be 1–160 characters."
	};
	if (typeof payload.termsContent !== "string" || payload.termsContent.length < 1 || payload.termsContent.length > 15e3) return {
		field: "termsContent",
		message: "Terms content must be 1–15,000 characters."
	};
	if (typeof payload.termsVersion !== "number" || !Number.isInteger(payload.termsVersion) || payload.termsVersion < 1 || payload.termsVersion > 1e4) return {
		field: "termsVersion",
		message: "Terms version must be a whole number between 1 and 10,000."
	};
	return null;
}
async function refreshAndVerifyAdminAuth(operation, path) {
	const currentUser = auth.currentUser;
	if (!currentUser) throw new StorefrontSaveError("Please sign in with a verified Admin account before saving.", {
		source: "auth",
		operation,
		path,
		message: "No active Firebase Auth session was found.",
		authEmail: null,
		emailVerified: false,
		claimEmailVerified: null,
		providerId: null,
		tokenRefreshed: false,
		isBootstrappedAdmin: false
	});
	let tokenRefreshed = false;
	try {
		await currentUser.getIdToken(true);
		tokenRefreshed = true;
	} catch {
		tokenRefreshed = false;
	}
	let claimEmail = currentUser.email ?? null;
	let claimEmailVerified = currentUser.emailVerified;
	let providerId = currentUser.providerData[0]?.providerId ?? null;
	try {
		const tokenResult = await currentUser.getIdTokenResult(false);
		claimEmail = typeof tokenResult.claims.email === "string" ? tokenResult.claims.email : claimEmail;
		claimEmailVerified = typeof tokenResult.claims.email_verified === "boolean" ? tokenResult.claims.email_verified : claimEmailVerified;
		providerId = tokenResult.signInProvider ?? providerId;
	} catch {}
	const bootstrapped = isBootstrappedAdminEmail(claimEmail ?? currentUser.email);
	if (!currentUser.emailVerified || claimEmailVerified !== true) throw new StorefrontSaveError("Your sign-in token does not have a verified email claim. Please sign out and sign back in with Google.", {
		source: "auth",
		operation,
		path,
		message: "Refreshed Auth ID token email_verified claim is not true.",
		authEmail: claimEmail ?? currentUser.email ?? null,
		emailVerified: currentUser.emailVerified,
		claimEmailVerified,
		providerId,
		tokenRefreshed,
		isBootstrappedAdmin: bootstrapped
	});
	return {
		user: currentUser,
		tokenRefreshed,
		claimEmail,
		claimEmailVerified,
		providerId,
		isBootstrappedAdmin: bootstrapped
	};
}
function throwStorefrontFirestoreError(error, operationType, path, ctx, docExists) {
	const errMessage = error instanceof Error ? error.message : String(error);
	const errInfo = {
		error: errMessage,
		authInfo: {
			userId: auth.currentUser?.uid ?? null,
			email: auth.currentUser?.email ?? null,
			emailVerified: auth.currentUser?.emailVerified ?? null,
			isAnonymous: auth.currentUser?.isAnonymous ?? null,
			tenantId: auth.currentUser?.tenantId ?? null,
			providerInfo: auth.currentUser?.providerData?.map((provider) => ({
				providerId: provider.providerId,
				email: provider.email
			})) || []
		},
		operationType,
		path
	};
	console.error("Firestore Error: ", JSON.stringify(errInfo));
	const op = operationType === OperationType.CREATE ? "create" : operationType === OperationType.UPDATE ? "update" : "write";
	throw new StorefrontSaveError(JSON.stringify(errInfo), {
		source: "firestore",
		operation: op,
		path,
		message: errMessage,
		authEmail: ctx.claimEmail ?? auth.currentUser?.email ?? null,
		emailVerified: auth.currentUser?.emailVerified ?? false,
		claimEmailVerified: ctx.claimEmailVerified,
		providerId: ctx.providerId,
		tokenRefreshed: ctx.tokenRefreshed,
		isBootstrappedAdmin: ctx.isBootstrappedAdmin,
		docExists
	});
}
function buildStorefrontPayload(input) {
	const cleanCarouselIds = Array.isArray(input.carouselBookIds) ? Array.from(new Set(input.carouselBookIds.map((id) => id.trim().slice(0, 128)).filter(Boolean))).slice(0, 10) : [];
	const cleanCategoryOrder = normalizeHomeCategoryOrder(input.homeCategoryOrder);
	return {
		directBagEnabled: Boolean(input.directBagEnabled),
		amazonEnabled: Boolean(input.amazonEnabled),
		amazonLabel: (input.amazonLabel.trim() || "Buy on Amazon").slice(0, 80),
		amazonUrlTemplate: input.amazonUrlTemplate.trim().slice(0, 600),
		secondaryEnabled: Boolean(input.secondaryEnabled),
		secondaryLabel: (input.secondaryLabel.trim() || "Buy Elsewhere").slice(0, 80),
		secondaryUrlTemplate: input.secondaryUrlTemplate.trim().slice(0, 600),
		contactEmail: sanitizeContactEmail(input.contactEmail),
		instagramEnabled: Boolean(input.instagramEnabled),
		instagramUrl: sanitizeSocialUrl(input.instagramUrl),
		twitterEnabled: Boolean(input.twitterEnabled),
		twitterUrl: sanitizeSocialUrl(input.twitterUrl),
		youtubeEnabled: Boolean(input.youtubeEnabled),
		youtubeUrl: sanitizeSocialUrl(input.youtubeUrl),
		facebookEnabled: Boolean(input.facebookEnabled),
		facebookUrl: sanitizeSocialUrl(input.facebookUrl),
		linkedinEnabled: Boolean(input.linkedinEnabled),
		linkedinUrl: sanitizeSocialUrl(input.linkedinUrl),
		threadsEnabled: Boolean(input.threadsEnabled),
		threadsUrl: sanitizeSocialUrl(input.threadsUrl),
		tiktokEnabled: Boolean(input.tiktokEnabled),
		tiktokUrl: sanitizeSocialUrl(input.tiktokUrl),
		pinterestEnabled: Boolean(input.pinterestEnabled),
		pinterestUrl: sanitizeSocialUrl(input.pinterestUrl),
		mastodonEnabled: Boolean(input.mastodonEnabled),
		mastodonUrl: sanitizeSocialUrl(input.mastodonUrl),
		heroStyle: parseHeroStyle(input.heroStyle),
		heroScrim: parseHeroScrim(input.heroScrim),
		heroExploreLabel: (input.heroExploreLabel.trim() || "Explore the Book").slice(0, 60),
		heroExploreAction: parseHeroExploreAction(input.heroExploreAction),
		heroShowAuthorBtn: Boolean(input.heroShowAuthorBtn),
		heroAuthorBtnLabel: (input.heroAuthorBtnLabel.trim() || "Meet the Author").slice(0, 60),
		heroShowMoreBtn: Boolean(input.heroShowMoreBtn),
		heroMoreBtnLabel: (input.heroMoreBtnLabel.trim() || "Buy Book").slice(0, 60),
		heroShowMeta: Boolean(input.heroShowMeta),
		heroShowDescription: Boolean(input.heroShowDescription),
		carouselBookIds: cleanCarouselIds,
		homeCategoryOrder: cleanCategoryOrder,
		homeNewsletterEnabled: Boolean(input.homeNewsletterEnabled),
		homeNewsletterEyebrow: (input.homeNewsletterEyebrow ?? "").trim().slice(0, 80),
		homeNewsletterTitle: (input.homeNewsletterTitle ?? "").trim().slice(0, 160),
		homeNewsletterDescription: (input.homeNewsletterDescription ?? "").trim().slice(0, 400),
		homeNewsletterCtaLabel: ((input.homeNewsletterCtaLabel ?? "").trim() || "Read Dispatch").slice(0, 60),
		homeNewsletterNewsId: (input.homeNewsletterNewsId ?? "").trim().slice(0, 128),
		homeNewsletterPosition: parseHomeNewsletterPosition(input.homeNewsletterPosition),
		footerBrandTitle: (input.footerBrandTitle ?? "").trim().slice(0, 80),
		footerTagline: (input.footerTagline ?? "").trim().slice(0, 200),
		footerShowNav: Boolean(input.footerShowNav),
		footerNavLinks: (input.footerNavLinks ?? []).slice(0, 10).map((item) => ({
			label: String(item.label ?? "").trim().slice(0, 60),
			target: sanitizeFooterTarget(String(item.target ?? ""))
		})).filter((item) => item.label.length > 0 && item.target.length > 0),
		footerShowColumns: Boolean(input.footerShowColumns),
		footerColumns: (input.footerColumns ?? []).slice(0, 4).map((item) => ({
			heading: String(item.heading ?? "").trim().slice(0, 80),
			body: String(item.body ?? "").trim().slice(0, 400)
		})).filter((item) => item.heading.length > 0 || item.body.length > 0),
		footerShowSocial: Boolean(input.footerShowSocial),
		footerCopyright: (input.footerCopyright ?? "").trim().slice(0, 160),
		termsEnabled: Boolean(input.termsEnabled),
		termsRequiredForNewUsers: Boolean(input.termsRequiredForNewUsers),
		termsTitle: ((input.termsTitle ?? "").trim() || "Terms & Conditions").slice(0, 160),
		termsContent: ((input.termsContent ?? "").trim() || "## 1. Welcome to h1 Publishing\n\nBy accessing **h1publishing.com** or signing in with your Google account, you agree to abide by these Terms & Conditions. If you do not agree, please decline and sign out.\n\n## 2. Reader Accounts & Sign-In\n\n- Reader accounts authenticate via verified Google Sign-In.\n- Your display name and verified email address are stored solely to maintain your reader profile and press preferences.\n- You are responsible for keeping your Google credentials secure and providing accurate profile details.\n\n## 3. Editorial Content & Intellectual Property\n\n- All book synopses, monographs, interior plates, essays, typography, and press dispatches published on h1 Publishing remain the intellectual property of h1 Publishing and its respective authors.\n- You may browse, read, and share links to public pages for personal, non-commercial use. Automated scraping, redistribution, or commercial reproduction without written permission is prohibited.\n\n## 4. Third-Party Bookseller Links\n\n- Purchasing links on edition pages direct you to independent external retailers (such as Amazon or Bookshop.org).\n- Any purchases made on third-party websites are governed by those retailers' own terms, pricing, shipping policies, and privacy notices.\n\n## 5. Acceptable Use\n\nYou agree not to misuse the platform, attempt unauthorized access to administrative workspaces or private records, or submit harmful links, automated abuse, or deceptive content.\n\n## 6. Updates & Contact\n\nh1 Publishing may revise these Terms & Conditions as our publishing house evolves. Questions regarding these terms or rights inquiries can be directed to [press@h1publishing.com](mailto:press@h1publishing.com).").slice(0, 15e3),
		termsVersion: Math.max(1, Math.min(1e4, Math.round(Number(input.termsVersion) || 1))),
		termsUpdatedDate: ((input.termsUpdatedDate ?? "").trim() || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).slice(0, 40),
		updatedAt: serverTimestamp()
	};
}
async function diagnoseStorefrontWriteAccess(draftSettings) {
	const path = "settings/storefront";
	const preflightErr = validateStorefrontPayloadAgainstRules(buildStorefrontPayload(draftSettings));
	const currentUser = auth.currentUser;
	if (!currentUser) return {
		source: "auth",
		operation: "update",
		path,
		message: "Not signed in.",
		authEmail: null,
		emailVerified: false,
		claimEmailVerified: null,
		providerId: null,
		tokenRefreshed: false,
		isBootstrappedAdmin: false,
		docExists: null
	};
	let tokenRefreshed = false;
	try {
		await currentUser.getIdToken(true);
		tokenRefreshed = true;
	} catch {
		tokenRefreshed = false;
	}
	let claimEmail = currentUser.email ?? null;
	let claimEmailVerified = currentUser.emailVerified;
	let providerId = currentUser.providerData[0]?.providerId ?? null;
	try {
		const tokenResult = await currentUser.getIdTokenResult(false);
		claimEmail = typeof tokenResult.claims.email === "string" ? tokenResult.claims.email : claimEmail;
		claimEmailVerified = typeof tokenResult.claims.email_verified === "boolean" ? tokenResult.claims.email_verified : claimEmailVerified;
		providerId = tokenResult.signInProvider ?? providerId;
	} catch {}
	let docExists = null;
	try {
		docExists = (await getDoc(doc(db, "settings", "storefront"))).exists();
	} catch {
		docExists = null;
	}
	const bootstrapped = isBootstrappedAdminEmail(claimEmail ?? currentUser.email);
	if (preflightErr) return {
		source: "preflight",
		operation: docExists ? "update" : "create",
		path,
		message: preflightErr.message,
		failingField: preflightErr.field,
		authEmail: claimEmail,
		emailVerified: currentUser.emailVerified,
		claimEmailVerified,
		providerId,
		tokenRefreshed,
		isBootstrappedAdmin: bootstrapped,
		docExists
	};
	return {
		source: claimEmailVerified === true ? "firestore" : "auth",
		operation: docExists ? "update" : "create",
		path,
		message: claimEmailVerified !== true ? "Refreshed token is missing email_verified = true." : "Auth token claims and client payload checks passed.",
		authEmail: claimEmail,
		emailVerified: currentUser.emailVerified,
		claimEmailVerified,
		providerId,
		tokenRefreshed,
		isBootstrappedAdmin: bootstrapped,
		docExists
	};
}
async function saveHomeCategoryOrder(order, fallbackSettings) {
	const path = "settings/storefront";
	const cleanCategoryOrder = normalizeHomeCategoryOrder(order);
	const preflightErr = validateHomeCategoryOrderRule(cleanCategoryOrder);
	if (preflightErr) throw new StorefrontSaveError(preflightErr.message, {
		source: "preflight",
		operation: "update",
		path,
		message: preflightErr.message,
		failingField: preflightErr.field,
		authEmail: auth.currentUser?.email ?? null,
		emailVerified: auth.currentUser?.emailVerified ?? false
	});
	const ctx = await refreshAndVerifyAdminAuth("update", path);
	const docRef = doc(db, "settings", "storefront");
	let docExists = false;
	try {
		docExists = (await getDoc(docRef)).exists();
	} catch {
		docExists = true;
	}
	if (!docExists) return saveStorefrontSettings({
		...fallbackSettings,
		homeCategoryOrder: cleanCategoryOrder
	});
	try {
		await updateDoc(docRef, {
			homeCategoryOrder: cleanCategoryOrder,
			updatedAt: serverTimestamp()
		});
		return {
			...fallbackSettings,
			homeCategoryOrder: cleanCategoryOrder,
			updatedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
	} catch (error) {
		throwStorefrontFirestoreError(error, OperationType.UPDATE, path, ctx, true);
	}
}
async function saveStorefrontSettings(input) {
	const path = "settings/storefront";
	const payload = buildStorefrontPayload(input);
	const preflightErr = validateStorefrontPayloadAgainstRules(payload);
	if (preflightErr) throw new StorefrontSaveError(preflightErr.message, {
		source: "preflight",
		operation: "write",
		path,
		message: preflightErr.message,
		failingField: preflightErr.field,
		authEmail: auth.currentUser?.email ?? null,
		emailVerified: auth.currentUser?.emailVerified ?? false
	});
	const ctx = await refreshAndVerifyAdminAuth("write", path);
	try {
		await setDoc(doc(db, "settings", "storefront"), payload);
		return {
			directBagEnabled: payload.directBagEnabled,
			amazonEnabled: payload.amazonEnabled,
			amazonLabel: payload.amazonLabel,
			amazonUrlTemplate: payload.amazonUrlTemplate,
			secondaryEnabled: payload.secondaryEnabled,
			secondaryLabel: payload.secondaryLabel,
			secondaryUrlTemplate: payload.secondaryUrlTemplate,
			contactEmail: payload.contactEmail,
			instagramEnabled: payload.instagramEnabled,
			instagramUrl: payload.instagramUrl,
			twitterEnabled: payload.twitterEnabled,
			twitterUrl: payload.twitterUrl,
			youtubeEnabled: payload.youtubeEnabled,
			youtubeUrl: payload.youtubeUrl,
			facebookEnabled: payload.facebookEnabled,
			facebookUrl: payload.facebookUrl,
			linkedinEnabled: payload.linkedinEnabled,
			linkedinUrl: payload.linkedinUrl,
			threadsEnabled: payload.threadsEnabled,
			threadsUrl: payload.threadsUrl,
			tiktokEnabled: payload.tiktokEnabled,
			tiktokUrl: payload.tiktokUrl,
			pinterestEnabled: payload.pinterestEnabled,
			pinterestUrl: payload.pinterestUrl,
			mastodonEnabled: payload.mastodonEnabled,
			mastodonUrl: payload.mastodonUrl,
			heroStyle: payload.heroStyle,
			heroScrim: payload.heroScrim,
			heroExploreLabel: payload.heroExploreLabel,
			heroExploreAction: payload.heroExploreAction,
			heroShowAuthorBtn: payload.heroShowAuthorBtn,
			heroAuthorBtnLabel: payload.heroAuthorBtnLabel,
			heroShowMoreBtn: payload.heroShowMoreBtn,
			heroMoreBtnLabel: payload.heroMoreBtnLabel,
			heroShowMeta: payload.heroShowMeta,
			heroShowDescription: payload.heroShowDescription,
			carouselBookIds: payload.carouselBookIds,
			homeCategoryOrder: payload.homeCategoryOrder,
			homeNewsletterEnabled: payload.homeNewsletterEnabled,
			homeNewsletterEyebrow: payload.homeNewsletterEyebrow,
			homeNewsletterTitle: payload.homeNewsletterTitle,
			homeNewsletterDescription: payload.homeNewsletterDescription,
			homeNewsletterCtaLabel: payload.homeNewsletterCtaLabel,
			homeNewsletterNewsId: payload.homeNewsletterNewsId,
			homeNewsletterPosition: payload.homeNewsletterPosition,
			footerBrandTitle: payload.footerBrandTitle,
			footerTagline: payload.footerTagline,
			footerShowNav: payload.footerShowNav,
			footerNavLinks: payload.footerNavLinks,
			footerShowColumns: payload.footerShowColumns,
			footerColumns: payload.footerColumns,
			footerShowSocial: payload.footerShowSocial,
			footerCopyright: payload.footerCopyright,
			termsEnabled: payload.termsEnabled,
			termsRequiredForNewUsers: payload.termsRequiredForNewUsers,
			termsTitle: payload.termsTitle,
			termsContent: payload.termsContent,
			termsVersion: payload.termsVersion,
			termsUpdatedDate: payload.termsUpdatedDate,
			updatedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
	} catch (error) {
		throwStorefrontFirestoreError(error, OperationType.WRITE, path, ctx, null);
	}
}
async function seedStarterCatalogToFirestore(books) {
	const path = "products";
	const batch = writeBatch(db);
	const limited = books.slice(0, 10);
	for (const book of limited) {
		const docRef = doc(db, path, book.id);
		const payload = {
			title: book.title.slice(0, 160),
			description: book.description.slice(0, 3e3),
			regularPrice: book.regularPrice,
			offerPrice: Math.min(book.offerPrice, book.regularPrice),
			category: book.category.slice(0, 80),
			images: book.images.slice(0, 10),
			isActive: book.isActive,
			createdAt: serverTimestamp(),
			updatedAt: serverTimestamp()
		};
		if (book.author) payload.author = book.author.slice(0, 120);
		if (book.isbn) payload.isbn = book.isbn.slice(0, 40);
		if (book.format) payload.format = book.format.slice(0, 60);
		if (book.pages) payload.pages = book.pages;
		if (book.publicationYear) payload.publicationYear = book.publicationYear;
		if (book.publisher) payload.publisher = book.publisher.slice(0, 120);
		if (book.amazonUrl) payload.amazonUrl = book.amazonUrl.slice(0, 600);
		if (book.secondaryUrl) payload.secondaryUrl = book.secondaryUrl.slice(0, 600);
		batch.set(docRef, payload);
	}
	try {
		await batch.commit();
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, path);
	}
}
function buildNewsPayload(input) {
	const title = input.title.trim().slice(0, 160);
	const markdownContent = input.markdownContent.trim().slice(0, 15e3);
	const publishedDate = (input.publishedDate.trim() || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).slice(0, 40);
	if (!title) throw new Error("News headline is required.");
	if (!markdownContent) throw new Error("Markdown release content is required.");
	const payload = {
		title,
		markdownContent,
		publishedDate,
		isPublished: Boolean(input.isPublished)
	};
	if (input.summary && input.summary.trim()) payload.summary = input.summary.trim().slice(0, 400);
	const cleanCover = sanitizeImageUrl(input.coverImage, 2e3);
	if (cleanCover) payload.coverImage = cleanCover;
	return payload;
}
async function fetchPublicNews() {
	const path = "news";
	try {
		const q = query(collection(db, path), where("isPublished", "==", true), limit(30));
		return (await getDocs(q)).docs.map((d) => mapNewsDoc(d.id, d.data())).sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, path);
	}
}
async function fetchAllNewsAdmin() {
	const path = "news";
	try {
		const q = query(collection(db, path), limit(50));
		return (await getDocs(q)).docs.map((d) => mapNewsDoc(d.id, d.data())).sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, path);
	}
}
async function createNewsPost(input) {
	const id = sanitizeId(input.title);
	const path = `news/${id}`;
	const validated = buildNewsPayload(input);
	try {
		await setDoc(doc(db, "news", id), {
			...validated,
			createdAt: serverTimestamp(),
			updatedAt: serverTimestamp()
		});
		return {
			id,
			title: String(validated.title),
			summary: typeof validated.summary === "string" ? validated.summary : void 0,
			markdownContent: String(validated.markdownContent),
			publishedDate: String(validated.publishedDate),
			coverImage: typeof validated.coverImage === "string" ? validated.coverImage : void 0,
			isPublished: Boolean(validated.isPublished),
			createdAt: (/* @__PURE__ */ new Date()).toISOString(),
			updatedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
	} catch (error) {
		handleFirestoreError(error, OperationType.CREATE, path);
	}
}
async function updateNewsPost(id, input) {
	const path = `news/${id}`;
	const docRef = doc(db, "news", id);
	const validated = buildNewsPayload(input);
	try {
		const existingSnap = await getDoc(docRef);
		if (!existingSnap.exists()) {
			await setDoc(docRef, {
				...validated,
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp()
			});
			return;
		}
		const existingCreatedAt = existingSnap.data()?.createdAt ?? serverTimestamp();
		await setDoc(docRef, {
			...validated,
			createdAt: existingCreatedAt,
			updatedAt: serverTimestamp()
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.UPDATE, path);
	}
}
async function deleteNewsPost(id) {
	const path = `news/${id}`;
	try {
		await deleteDoc(doc(db, "news", id));
	} catch (error) {
		handleFirestoreError(error, OperationType.DELETE, path);
	}
}
async function seedStarterNewsToFirestore(posts) {
	const path = "news";
	const batch = writeBatch(db);
	for (const post of posts.slice(0, 10)) {
		const docRef = doc(db, path, post.id);
		const payload = {
			title: post.title.slice(0, 160),
			markdownContent: post.markdownContent.slice(0, 15e3),
			publishedDate: post.publishedDate.slice(0, 40),
			isPublished: post.isPublished,
			createdAt: serverTimestamp(),
			updatedAt: serverTimestamp()
		};
		if (post.summary) payload.summary = post.summary.slice(0, 400);
		if (post.coverImage) payload.coverImage = post.coverImage.slice(0, 2e3);
		batch.set(docRef, payload);
	}
	try {
		await batch.commit();
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, path);
	}
}
// src/components/AccountPage.tsx
var AccountPage = ({ currentUser, userAccount, isAdmin, authLoading, onSignInGoogle, onSignOut, onAccountUpdated, onNavigate }) => {
	const [fullName, setFullName] = useState("");
	const [phone, setPhone] = useState("");
	const [city, setCity] = useState("");
	const [saving, setSaving] = useState(false);
	const [signingIn, setSigningIn] = useState(false);
	const [savedNotice, setSavedNotice] = useState(null);
	const [errorMsg, setErrorMsg] = useState(null);
	useEffect(() => {
		if (userAccount) {
			setFullName(userAccount.fullName);
			setPhone(userAccount.phone || "");
			setCity(userAccount.city || "");
		} else if (currentUser) setFullName(currentUser.displayName || "");
	}, [userAccount, currentUser]);
	const handleSaveProfile = async (e) => {
		e.preventDefault();
		if (!currentUser || !userAccount) return;
		setErrorMsg(null);
		setSavedNotice(null);
		if (fullName.trim().length < 1) {
			setErrorMsg("Full name is required.");
			return;
		}
		setSaving(true);
		try {
			await updateUserAccountDetails(currentUser.uid, {
				fullName,
				phone,
				city
			});
			onAccountUpdated({
				...userAccount,
				fullName: fullName.trim(),
				phone: phone.trim(),
				city: city.trim()
			});
			setSavedNotice("Account details saved.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Unable to save account details.");
		} finally {
			setSaving(false);
		}
	};
	if (authLoading) return /* @__PURE__ */ jsx("main", {
		className: "max-w-[1280px] mx-auto px-4 sm:px-8 py-16",
		children: /* @__PURE__ */ jsx("div", {
			className: "max-w-md mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 text-center",
			children: /* @__PURE__ */ jsx("p", {
				className: "text-sm text-[#6B665D]",
				children: "Checking session..."
			})
		})
	});
	const handleGoogleClick = async () => {
		if (signingIn) return;
		setErrorMsg(null);
		setSigningIn(true);
		try {
			await onSignInGoogle();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Sign-in could not be completed. Please allow popups and try again.");
		} finally {
			setSigningIn(false);
		}
	};
	if (!currentUser) return /* @__PURE__ */ jsx("main", {
		className: "max-w-[1280px] mx-auto px-4 sm:px-8 py-16",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-w-md mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-5",
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: "space-y-2",
					children: [
						/* @__PURE__ */ jsx("p", {
							className: "text-xs font-medium text-[#736E65]",
							children: "Reader & Press Sign-In"
						}),
						/* @__PURE__ */ jsx("h1", {
							className: "font-serif text-3xl font-semibold text-[#161615]",
							children: "Sign in to h1 Publishing"
						}),
						/* @__PURE__ */ jsx("p", {
							className: "text-sm text-[#5A5751] leading-relaxed",
							children: "Sign in with your Google account. Your full name and email address are automatically saved to your account profile."
						})
					]
				}),
				errorMsg && /* @__PURE__ */ jsx("div", {
					role: "alert",
					className: "p-3 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-xs text-[#9F3120]",
					children: errorMsg
				}),
				/* @__PURE__ */ jsx("button", {
					type: "button",
					disabled: signingIn,
					onClick: () => void handleGoogleClick(),
					className: "w-full py-3 px-4 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer",
					children: signingIn ? "Opening Google Sign-In..." : "Continue with Google"
				})
			]
		})
	});
	return /* @__PURE__ */ jsxs("main", {
		className: "max-w-[1280px] mx-auto px-3.5 sm:px-8 py-6 sm:py-12 space-y-8 sm:space-y-10",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E1D8] pb-6",
			children: [/* @__PURE__ */ jsxs("div", {
				className: "space-y-1",
				children: [/* @__PURE__ */ jsxs("p", {
					className: "text-xs text-[#6B665D]",
					children: [
						"Signed in as",
						" ",
						/* @__PURE__ */ jsx("span", {
							className: "font-mono text-[#161615]",
							children: userAccount?.email || currentUser.email
						})
					]
				}), /* @__PURE__ */ jsx("h1", {
					className: "font-serif text-3xl font-semibold text-[#161615]",
					children: userAccount?.fullName || currentUser.displayName || "Your Account"
				})]
			}), /* @__PURE__ */ jsxs("div", {
				className: "flex flex-wrap items-center gap-3",
				children: [isAdmin && /* @__PURE__ */ jsxs("button", {
					type: "button",
					onClick: () => onNavigate("admin"),
					className: "inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#B83B28] hover:bg-[#9F3120] text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer",
					children: [/* @__PURE__ */ jsx(ShieldCheck, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: "Open Admin Desk" })]
				}), /* @__PURE__ */ jsxs("button", {
					type: "button",
					onClick: () => void onSignOut(),
					className: "inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#D8D3C8] bg-white text-[#161615] rounded-lg hover:bg-[#F3F1EC] transition-colors whitespace-nowrap cursor-pointer",
					children: [/* @__PURE__ */ jsx(LogOut, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: "Sign Out" })]
				})]
			})]
		}), /* @__PURE__ */ jsxs("section", {
			"aria-label": "Account Details",
			className: "max-w-2xl bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-5",
			children: [/* @__PURE__ */ jsxs("div", {
				className: "flex items-center gap-2.5 border-b border-[#ECE8DF] pb-4",
				children: [/* @__PURE__ */ jsx(User, { className: "w-4 h-4 text-[#161615]" }), /* @__PURE__ */ jsx("h2", {
					className: "font-serif text-xl font-semibold text-[#161615]",
					children: "Account Profile"
				})]
			}), /* @__PURE__ */ jsxs("form", {
				onSubmit: handleSaveProfile,
				className: "space-y-4",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ jsx("label", {
							htmlFor: "acc-name",
							className: "block text-xs font-medium text-[#45423D]",
							children: "Full Name (from Google Account)"
						}), /* @__PURE__ */ jsx("input", {
							id: "acc-name",
							type: "text",
							required: true,
							value: fullName,
							onChange: (e) => setFullName(e.target.value),
							className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ jsx("label", {
							htmlFor: "acc-email",
							className: "block text-xs font-medium text-[#45423D]",
							children: "Email Address (from Google Account)"
						}), /* @__PURE__ */ jsx("input", {
							id: "acc-email",
							type: "email",
							readOnly: true,
							value: userAccount?.email || currentUser.email || "",
							className: "w-full px-3.5 py-2.5 text-sm font-mono bg-[#F3F1EC] text-[#5A5751] border border-[#E5E1D8] rounded-lg cursor-not-allowed"
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "space-y-1.5",
							children: [/* @__PURE__ */ jsx("label", {
								htmlFor: "acc-phone",
								className: "block text-xs font-medium text-[#45423D]",
								children: "Phone Number (optional)"
							}), /* @__PURE__ */ jsx("input", {
								id: "acc-phone",
								type: "tel",
								value: phone,
								onChange: (e) => setPhone(e.target.value),
								placeholder: "+1 555 234 5678",
								className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
							})]
						}), /* @__PURE__ */ jsxs("div", {
							className: "space-y-1.5",
							children: [/* @__PURE__ */ jsx("label", {
								htmlFor: "acc-city",
								className: "block text-xs font-medium text-[#45423D]",
								children: "City (optional)"
							}), /* @__PURE__ */ jsx("input", {
								id: "acc-city",
								type: "text",
								value: city,
								onChange: (e) => setCity(e.target.value),
								placeholder: "London",
								className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
							})]
						})]
					}),
					savedNotice && /* @__PURE__ */ jsxs("div", {
						className: "p-3 rounded-lg bg-[#EDF6F0] border border-[#C2E0CE] text-xs text-[#1E6B47] flex items-center gap-2",
						children: [/* @__PURE__ */ jsx(Check, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ jsx("span", { children: savedNotice })]
					}),
					errorMsg && /* @__PURE__ */ jsx("div", {
						role: "alert",
						className: "p-3 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-xs text-[#9F3120]",
						children: errorMsg
					}),
					/* @__PURE__ */ jsx("button", {
						type: "submit",
						disabled: saving,
						className: "px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer",
						children: saving ? "Saving..." : "Save Account Details"
					})
				]
			})]
		})]
	});
};
// src/data/catalogSeed.ts
var STUDIO_IMAGE_PRESETS = [
	{
		label: "Structure Linen Monograph",
		url: "/src/assets/images/book_architectural_silence_1796549211742.jpg"
	},
	{
		label: "Plantae Botanical Hardcover",
		url: "/src/assets/images/book_botanical_atlas_1796549212646.jpg"
	},
	{
		label: "Grid Structure Type Jacket",
		url: "/src/assets/images/book_typography_craft_1796549212591.jpg"
	},
	{
		label: "The Distant Horizon Linen",
		url: "/src/assets/images/book_coastal_chronicles_1796549213475.jpg"
	},
	{
		label: "Civic Light Colonnade",
		url: "/src/assets/images/cover_civic_brutalist_1797168674073.jpg"
	},
	{
		label: "Alpine Herbarium Plate",
		url: "/src/assets/images/cover_alpine_herbarium_1797168676619.jpg"
	},
	{
		label: "Tidal Estuaries Painting",
		url: "/src/assets/images/cover_tidal_marshes_1797168675065.jpg"
	},
	{
		label: "Bookbinding & Cotton Paper",
		url: "/src/assets/images/cover_letters_craft_1797168678538.jpg"
	},
	{
		label: "Winter Observatory Night",
		url: "/src/assets/images/cover_winter_observatory_1797168677311.jpg"
	},
	{
		label: "Open Essay Spread Photo",
		url: "/src/assets/images/promo_literary_essays_1796549210244.jpg"
	}
];
var AUTHOR_BIOS = {
	"Marcus Weber": {
		discipline: "Architectural Historian & Draughtsman",
		location: "Zurich & Basel",
		bio: "Marcus Weber writes on civic timber construction, poured-concrete acoustics, and daylighting across post-war European public architecture. Trained in architectural history at ETH Zurich, his monographs pair measured section drawings with long-form essays on material permanence.",
		quote: "Architecture reveals its discipline not in spectacle, but in the quiet weight of stone meeting winter light."
	},
	"Elias Hoffman": {
		discipline: "Editorial Typographer & Book Designer",
		location: "Frankfurt & Leipzig",
		bio: "Elias Hoffman has spent two decades designing museum catalogues, literary quarterlies, and letterpress specimens. His work investigates modular Swiss grid proportions, optical letterspacing, and the physical dialogue between ink and uncoated cotton paper.",
		quote: "A page grid is never a cage; it is the silent acoustics that let prose speak clearly."
	},
	"Nadia Lindqvist": {
		discipline: "Architectural Photographer & Essayist",
		location: "Stockholm",
		bio: "Nadia Lindqvist documents Nordic and Central European civic structures at dawn using medium-format film. Her books examine how concrete, brick, and oak soften with decades of civic use.",
		quote: "Civic buildings age honestly when light is treated as their primary structural material."
	},
	"Isobel Harper & Jonathon Reed": {
		discipline: "Botanical Illustrators & Naturalists",
		location: "Edinburgh",
		bio: "Working together for nearly two decades across Scottish and Scandinavian woodlands, Isobel Harper and Jonathon Reed combine taxonomic precision with copper-plate and lithographic field observation.",
		quote: "To draw a single fern frond slowly is to read twenty seasons of rainfall and frost."
	},
	"Dr. Clara Vance": {
		discipline: "Alpine Botanist & Archivist",
		location: "Innsbruck",
		bio: "Dr. Clara Vance curates high-altitude herbarium collections and researches micro-climatic flora above the European tree line. Her visual plates restore nineteenth-century botanical fieldwork for contemporary readers.",
		quote: "Above two thousand meters, every leaf is an argument for endurance."
	},
	"Owen Mercer": {
		discipline: "Coastal Ecologist & Cartographer",
		location: "Norfolk",
		bio: "Owen Mercer writes natural history shaped by tide tables, estuary maps, and seasonal shorebird migrations along the North Atlantic coast.",
		quote: "A salt marsh refuses every boundary line except the daily rhythm of the moon."
	},
	"Julian Thornton": {
		discipline: "Essayist & Cultural Historian",
		location: "Oxford & Kyoto",
		bio: "Julian Thornton writes meditative cultural criticism exploring silence, monastic reading spaces, acoustic stillness, and slow studio craftsmanship across East and West.",
		quote: "Quietude is not the absence of thought, but the condition in which attention becomes whole."
	},
	"Marguerite Delacroix": {
		discipline: "Literary Archivist & Epistolary Editor",
		location: "Lyon",
		bio: "Marguerite Delacroix edits correspondence and studio notebooks from independent bookbinders, punchcutters, and ceramicists working outside industrial manufacture.",
		quote: "What a craftsman repairs rather than replaces forms the real autobiography of a workshop."
	},
	"Eliza Harper": {
		discipline: "Novelist & Maritime Chronicler",
		location: "Northumberland",
		bio: "Eliza Harper writes atmospheric coastal fiction rooted in cartography, maritime history, and North Sea weather. Her novels linger on human memory against vast tidal horizons.",
		quote: "Every coastline keeps two maps: the one surveyed in ink, and the one remembered in salt."
	},
	"Soren Lindholm": {
		discipline: "Novelist & Former Meteorologist",
		location: "Tromsø",
		bio: "After spending winters at Arctic weather observatories, Soren Lindholm turned to writing literary chronicles of isolation, astronomical patience, and northern landscapes.",
		quote: "In the polar night, time stops moving forward and begins to deepen."
	}
};
var STARTER_CATALOG = [
	{
		id: "h1-structure-architectural-monograph",
		title: "Structure: An Architectural Monograph",
		author: "Marcus Weber",
		publicationYear: 2026,
		publisher: "h1 Publishing",
		description: "A comprehensive inquiry into timber, poured concrete, and quiet light across thirty European civic buildings. Bound in charcoal Belgian linen with a blind-debossed structural grid on the front board and Smyth-sewn signatures that open completely flat on a drafting desk.",
		regularPrice: 78,
		offerPrice: 64,
		category: "Architecture & Design",
		images: [
			"/src/assets/images/book_architectural_silence_1796549211742.jpg",
			"plate://spread/Structure%20Monograph/Marcus%20Weber/1F2421",
			"plate://colophon/Structure%20Monograph/978-1-914820-01-4/288"
		],
		isActive: true,
		isbn: "978-1-914820-01-4",
		format: "Linen Hardcover · 240 x 300 mm",
		pages: 288
	},
	{
		id: "h1-plantae-botanical-monograph",
		title: "Plantae: A Botanical Monograph",
		author: "Isobel Harper & Jonathon Reed",
		publicationYear: 2026,
		publisher: "h1 Publishing",
		description: "A richly engraved compendium of woodland flora, ancient oaks, and temperate ferns drawn from eighteen years of field observation. Bound in deep forest green buckram stamped in genuine copper foil with ribbon marker.",
		regularPrice: 88,
		offerPrice: 74,
		category: "Botanical & Natural History",
		images: [
			"/src/assets/images/book_botanical_atlas_1796549212646.jpg",
			"plate://spread/Plantae%20Monograph/Harper%20%26%20Reed/1B4332",
			"plate://colophon/Plantae%20Monograph/978-1-914820-04-5/340"
		],
		isActive: true,
		isbn: "978-1-914820-04-5",
		format: "Copper-Foil Buckram · 230 x 310 mm",
		pages: 340
	},
	{
		id: "h1-grid-structure-type",
		title: "Grid, Structure & Type",
		author: "Elias Hoffman",
		publicationYear: 2025,
		publisher: "h1 Publishing",
		description: "An authoritative visual grammar of contemporary editorial typography and proportional page geometry. Examines modular Swiss grids, optical kerning ratios, and ink-on-paper production tolerances with 180 full-bleed specimen reproductions.",
		regularPrice: 65,
		offerPrice: 52,
		category: "Architecture & Design",
		images: [
			"/src/assets/images/book_typography_craft_1796549212591.jpg",
			"plate://spread/Grid,%20Structure%20%26%20Type/Elias%20Hoffman/1E3A5F",
			"plate://colophon/Grid%20Structure%20Type/978-1-914820-02-1/312"
		],
		isActive: true,
		isbn: "978-1-914820-02-1",
		format: "French-Fold Jacket · 210 x 280 mm",
		pages: 312
	},
	{
		id: "h1-distant-horizon",
		title: "The Distant Horizon",
		author: "Eliza Harper",
		publicationYear: 2026,
		publisher: "h1 Publishing",
		description: "A luminous coastal novel set along a wind-swept North Sea peninsula, following a cartographer and her estranged brother as they reconstruct a lost maritime survey. Bound in slate-blue cloth with a printed cream wraparound band.",
		regularPrice: 38,
		offerPrice: 29,
		category: "Fiction & Chronicles",
		images: [
			"/src/assets/images/book_coastal_chronicles_1796549213475.jpg",
			"plate://spread/The%20Distant%20Horizon/Eliza%20Harper/3D5361",
			"plate://colophon/The%20Distant%20Horizon/978-1-914820-09-0/304"
		],
		isActive: true,
		isbn: "978-1-914820-09-0",
		format: "Clothbound Belly-Band Edition · 155 x 235 mm",
		pages: 304
	},
	{
		id: "h1-civic-light-concrete",
		title: "Civic Light & Brutalist Form",
		author: "Nadia Lindqvist",
		publicationYear: 2026,
		publisher: "h1 Publishing",
		description: "Archival field photography and measured section drawings documenting post-war municipal libraries, chapels, and concert halls. Printed on matte Munken Lynx stock to preserve deep shadow detail.",
		regularPrice: 72,
		offerPrice: 58,
		category: "Architecture & Design",
		images: [
			"/src/assets/images/cover_civic_brutalist_1797168674073.jpg",
			"/src/assets/images/promo_autumn_press_1796549210498.jpg",
			"plate://colophon/Civic%20Light%20Form/978-1-914820-03-8/256"
		],
		isActive: true,
		isbn: "978-1-914820-03-8",
		format: "Quarter-Cloth Hardcover · 225 x 290 mm",
		pages: 256
	},
	{
		id: "h1-alpine-herbarium-plates",
		title: "The Alpine Herbarium Plates",
		author: "Dr. Clara Vance",
		publicationYear: 2025,
		publisher: "h1 Publishing",
		description: "One hundred and forty high-altitude botanical specimens catalogued with Latin taxonomy, seasonal elevation charts, and hand-tinted lithographic restorations.",
		regularPrice: 68,
		offerPrice: 54,
		category: "Botanical & Natural History",
		images: [
			"/src/assets/images/cover_alpine_herbarium_1797168676619.jpg",
			"plate://spread/Alpine%20Herbarium/Clara%20Vance/2F4F3E",
			"plate://colophon/Alpine%20Herbarium/978-1-914820-05-2/224"
		],
		isActive: true,
		isbn: "978-1-914820-05-2",
		format: "Embossed Linen · 200 x 270 mm",
		pages: 224
	},
	{
		id: "h1-tidal-ecology-estuaries",
		title: "Tidal Ecology & Salt Marshes",
		author: "Owen Mercer",
		publicationYear: 2025,
		publisher: "h1 Publishing",
		description: "An illustrated natural history of Atlantic salt marshes, migratory shorebirds, and coastal reed beds accompanied by archival cartography and seasonal tide tables.",
		regularPrice: 58,
		offerPrice: 46,
		category: "Botanical & Natural History",
		images: [
			"/src/assets/images/cover_tidal_marshes_1797168675065.jpg",
			"plate://spread/Tidal%20Ecology/Owen%20Mercer/354F52",
			"plate://colophon/Tidal%20Ecology/978-1-914820-06-9/198"
		],
		isActive: true,
		isbn: "978-1-914820-06-9",
		format: "Hardcover · 195 x 260 mm",
		pages: 198
	},
	{
		id: "h1-history-of-quietude",
		title: "A History of Quietude",
		author: "Julian Thornton",
		publicationYear: 2025,
		publisher: "h1 Publishing",
		description: "Twelve meditative essays tracing silence, monastic reading rooms, and acoustic architecture from fourth-century desert hermitages to modern Japanese woodcraft studios.",
		regularPrice: 44,
		offerPrice: 36,
		category: "Literary Essays",
		images: [
			"/src/assets/images/promo_literary_essays_1796549210244.jpg",
			"plate://spread/A%20History%20of%20Quietude/Julian%20Thornton/4A4036",
			"plate://colophon/History%20of%20Quietude/978-1-914820-07-6/216"
		],
		isActive: true,
		isbn: "978-1-914820-07-6",
		format: "Raw Linen Hardcover · 150 x 225 mm",
		pages: 216
	},
	{
		id: "h1-letters-on-craft",
		title: "Letters on Slow Craft",
		author: "Marguerite Delacroix",
		publicationYear: 2024,
		publisher: "h1 Publishing",
		description: "Collected correspondence between bookbinders, typefounders, and ceramicists reflecting on patience, tool longevity, and tactile discipline in an accelerated century.",
		regularPrice: 42,
		offerPrice: 34,
		category: "Literary Essays",
		images: [
			"/src/assets/images/cover_letters_craft_1797168678538.jpg",
			"plate://spread/Letters%20on%20Slow%20Craft/M.%20Delacroix/7A3E2E",
			"plate://colophon/Letters%20on%20Slow%20Craft/978-1-914820-08-3/184"
		],
		isActive: true,
		isbn: "978-1-914820-08-3",
		format: "Sewn Paperback · 140 x 215 mm",
		pages: 184
	},
	{
		id: "h1-winter-observatory",
		title: "The Winter Observatory",
		author: "Soren Lindholm",
		publicationYear: 2026,
		publisher: "h1 Publishing",
		description: "Shortlisted for the Northern Book Prize, this atmospheric chronicle follows three astronomers overwintering in a mountain weather station as a comet crosses the polar sky.",
		regularPrice: 36,
		offerPrice: 28,
		category: "Fiction & Chronicles",
		images: [
			"/src/assets/images/cover_winter_observatory_1797168677311.jpg",
			"plate://spread/Winter%20Observatory/Soren%20Lindholm/1F2937",
			"plate://colophon/Winter%20Observatory/978-1-914820-10-6/268"
		],
		isActive: true,
		isbn: "978-1-914820-10-6",
		format: "Cloth Hardcover · 150 x 230 mm",
		pages: 268
	}
];
var STARTER_NEWS = [{
	id: "news-autumn-monograph-series",
	title: "Autumn Printing: Structure & Civic Light Editions Arrive",
	publishedDate: "2026-12-01",
	summary: "Our newest linen-bound architectural monographs have completed Smyth-sewn binding and enter the h1 Publishing permanent catalogue.",
	coverImage: "/src/assets/images/promo_autumn_press_1796549210498.jpg",
	isPublished: true,
	markdownContent: `## Two New Architectural Volumes Enter the Archive

We are pleased to announce the arrival of our winter architectural printings: **Structure: An Architectural Monograph** by *Marcus Weber* and **Civic Light & Brutalist Form** by *Nadia Lindqvist*.

Printed on archival **120gsm Munken Pure** stock and cased in Belgian linen boards, both editions are designed to lie completely flat for close inspection of architectural section drawings.

### Edition Highlights
- First-printing numbered colophon on acid-free cotton paper
- Blind-debossed cover geometry and Smyth-sewn signatures
- Full monograph dossier on [Structure: An Architectural Monograph](/books/structure-an-architectural-monograph)

> "A book should hold architectural light the same way a well-proportioned room does—quietly, without ornament, and built to outlast its season."

Explore every title in the [Complete Publications Archive](/books).`
}, {
	id: "news-plantae-botanical-folio",
	title: "New Release: Plantae — A Botanical Monograph",
	publishedDate: "2026-11-18",
	summary: "Two hundred and forty botanical plates pressed in deep forest green buckram stamped with copper foil.",
	coverImage: "/src/assets/images/book_botanical_atlas_1796549212646.jpg",
	isPublished: true,
	markdownContent: `## Field Plates from Eighteen Years of Botanical Study

**Plantae: A Botanical Monograph** gathers the lifelong woodland field notes and lithographic restorations of *Isobel Harper* and *Jonathon Reed*.

### Production Specifications
1. **Format:** Copper-foil stamped buckram hardcover (230 × 310 mm)
2. **Extent:** 340 pages with 240 full-plate illustrations
3. **Binding:** Smyth-sewn thread binding with woven ribbon marker

Read the full edition notes on the [Plantae Edition Page](/books/plantae-a-botanical-monograph).`
}];
// src/components/MarkdownRenderer.tsx
function stripBlockPrefixes(text) {
	if (!text) return "";
	return text.replace(/\r\n/g, "\n").split("\n").map((line) => line.trim()).filter((line) => line && !/^(-{3,}|\*{3,}|```.*)$/.test(line)).map((line) => line.replace(/^#{1,6}\s+/, "").replace(/^>\s?/, "").replace(/^[-*]\s+/, "").replace(/^\d+\.\s+/, "")).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}
function stripMarkdownSyntax(text) {
	if (!text) return "";
	return stripBlockPrefixes(text).replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*((?:[^*]|\*(?!\*))+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/\s+/g, " ").trim();
}
function renderInline(text, options = {}) {
	const { onNavigatePath, tone = "light", allowLinks = true } = options;
	const tokens = [];
	const pattern = /(!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|\*\*((?:[^*]|\*(?!\*))+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;
	const strongClass = tone === "dark" ? "font-semibold text-[#FAF8F4]" : "font-semibold text-[#161615]";
	const codeClass = tone === "dark" ? "font-mono text-[0.9em] bg-white/15 text-[#FAF8F4] px-1.5 py-0.5 rounded" : "font-mono text-[0.9em] bg-[#EFECE5] text-[#161615] px-1.5 py-0.5 rounded";
	const linkClass = tone === "dark" ? "text-[#F6E9C0] font-medium underline underline-offset-4 hover:text-white transition-colors" : "text-[#B83B28] font-medium underline underline-offset-4 hover:text-[#8E2B1C] transition-colors";
	let lastIndex = 0;
	let match;
	let keyIdx = 0;
	while ((match = pattern.exec(text)) !== null) {
		if (match.index > lastIndex) tokens.push(text.slice(lastIndex, match.index));
		if (match[2] !== void 0 && match[3] !== void 0) {
			const safeImgSrc = sanitizeImageUrl(match[3]);
			if (safeImgSrc && !safeImgSrc.startsWith("plate://")) tokens.push(/* @__PURE__ */ jsx("img", {
				src: safeImgSrc,
				alt: match[2] || "Editorial illustration",
				referrerPolicy: "no-referrer",
				className: "my-3 rounded-lg border border-[#E5E1D8] max-h-96 w-auto object-cover"
			}, `img-${keyIdx++}`));
		} else if (match[4] !== void 0 && match[5] !== void 0) {
			const safeLink = allowLinks ? sanitizeHrefTarget(match[5], {
				allowInternalPaths: true,
				allowMailto: true
			}) : null;
			if (safeLink) {
				if (safeLink.isInternal && onNavigatePath) tokens.push(/* @__PURE__ */ jsx("a", {
					href: safeLink.href,
					onClick: (e) => {
						e.preventDefault();
						onNavigatePath(safeLink.href);
					},
					className: linkClass,
					children: match[4]
				}, `link-${keyIdx++}`));
				else tokens.push(/* @__PURE__ */ jsx("a", {
					href: safeLink.href,
					target: safeLink.isInternal ? void 0 : "_blank",
					rel: safeLink.isInternal ? void 0 : "noopener noreferrer",
					className: linkClass,
					children: match[4]
				}, `link-${keyIdx++}`));
			} else tokens.push(match[4]);
		} else if (match[6] !== void 0) tokens.push(/* @__PURE__ */ jsx("strong", {
			className: strongClass,
			children: match[6]
		}, `b-${keyIdx++}`));
		else if (match[7] !== void 0) tokens.push(/* @__PURE__ */ jsx("em", {
			className: "italic",
			children: match[7]
		}, `i-${keyIdx++}`));
		else if (match[8] !== void 0) tokens.push(/* @__PURE__ */ jsx("code", {
			className: codeClass,
			children: match[8]
		}, `c-${keyIdx++}`));
		lastIndex = pattern.lastIndex;
	}
	if (lastIndex < text.length) tokens.push(text.slice(lastIndex));
	return tokens;
}
var InlineMarkdown = ({ text, onNavigatePath, tone = "light", allowLinks = true }) => {
	return /* @__PURE__ */ jsx(Fragment, { children: renderInline(text, {
		onNavigatePath,
		tone,
		allowLinks
	}) });
};
var MarkdownRenderer = ({ content, onNavigatePath, className = "", tone = "light", variant = "default", preserveLineBreaks = false }) => {
	const lines = content.replace(/\r\n/g, "\n").split("\n");
	const blocks = [];
	let i = 0;
	let seenFirstParagraph = false;
	const headingColorClass = tone === "dark" ? "text-[#FAF8F4]" : "text-[#161615]";
	const bodyTextClass = variant === "editorial" ? tone === "dark" ? "text-base sm:text-lg leading-relaxed text-[#EAE5DB]" : "text-base sm:text-lg leading-relaxed text-[#3E3B36]" : tone === "dark" ? "text-[15px] sm:text-base leading-relaxed text-[#EAE5DB]" : "text-[15px] sm:text-base leading-relaxed text-[#35332E]";
	const listTextClass = tone === "dark" ? "text-[15px] text-[#EAE5DB]" : "text-[15px] text-[#35332E]";
	while (i < lines.length) {
		const trimmed = lines[i].trim();
		if (!trimmed) {
			i++;
			continue;
		}
		if (trimmed.startsWith("```")) {
			const codeLines = [];
			i++;
			while (i < lines.length && !lines[i].trim().startsWith("```")) {
				codeLines.push(lines[i]);
				i++;
			}
			i++;
			blocks.push(/* @__PURE__ */ jsx("pre", {
				className: "p-4 rounded-lg bg-[#161615] text-[#FAFAF8] font-mono text-xs overflow-x-auto",
				children: /* @__PURE__ */ jsx("code", { children: codeLines.join("\n") })
			}, `pre-${blocks.length}`));
			continue;
		}
		if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
			blocks.push(/* @__PURE__ */ jsx("hr", { className: "border-[#E5E1D8] my-6" }, `hr-${blocks.length}`));
			i++;
			continue;
		}
		const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
		if (headingMatch) {
			const level = headingMatch[1].length;
			const inline = renderInline(headingMatch[2], {
				onNavigatePath,
				tone
			});
			if (level === 1) blocks.push(/* @__PURE__ */ jsx("h2", {
				className: `font-serif text-2xl sm:text-3xl font-semibold ${headingColorClass} leading-tight pt-2`,
				children: inline
			}, `h-${blocks.length}`));
			else if (level === 2) blocks.push(/* @__PURE__ */ jsx("h3", {
				className: `font-serif text-xl sm:text-2xl font-semibold ${headingColorClass} leading-snug pt-2`,
				children: inline
			}, `h-${blocks.length}`));
			else blocks.push(/* @__PURE__ */ jsx("h4", {
				className: `font-serif text-lg font-semibold ${headingColorClass} leading-snug pt-1`,
				children: inline
			}, `h-${blocks.length}`));
			i++;
			continue;
		}
		if (trimmed.startsWith(">")) {
			const quoteLines = [];
			while (i < lines.length && lines[i].trim().startsWith(">")) {
				quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
				i++;
			}
			blocks.push(/* @__PURE__ */ jsx("blockquote", {
				className: `border-l-2 border-[#B83B28] pl-4 py-1 italic font-serif text-base sm:text-lg ${tone === "dark" ? "text-[#EAE5DB]" : "text-[#45423D]"}`,
				children: renderInline(quoteLines.join(" "), {
					onNavigatePath,
					tone
				})
			}, `bq-${blocks.length}`));
			continue;
		}
		if (/^[-*]\s+/.test(trimmed)) {
			const items = [];
			while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
				items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
				i++;
			}
			blocks.push(/* @__PURE__ */ jsx("ul", {
				className: `list-disc pl-5 space-y-1.5 ${listTextClass}`,
				children: items.map((item, idx) => /* @__PURE__ */ jsx("li", {
					className: "leading-relaxed",
					children: renderInline(item, {
						onNavigatePath,
						tone
					})
				}, idx))
			}, `ul-${blocks.length}`));
			continue;
		}
		if (/^\d+\.\s+/.test(trimmed)) {
			const items = [];
			while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
				items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
				i++;
			}
			blocks.push(/* @__PURE__ */ jsx("ol", {
				className: `list-decimal pl-5 space-y-1.5 ${listTextClass}`,
				children: items.map((item, idx) => /* @__PURE__ */ jsx("li", {
					className: "leading-relaxed",
					children: renderInline(item, {
						onNavigatePath,
						tone
					})
				}, idx))
			}, `ol-${blocks.length}`));
			continue;
		}
		const imgOnlyMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
		if (imgOnlyMatch) {
			const safeImgSrc = sanitizeImageUrl(imgOnlyMatch[2]);
			if (safeImgSrc && !safeImgSrc.startsWith("plate://")) {
				blocks.push(/* @__PURE__ */ jsxs("figure", {
					className: "my-4",
					children: [/* @__PURE__ */ jsx("img", {
						src: safeImgSrc,
						alt: imgOnlyMatch[1] || "Editorial image",
						referrerPolicy: "no-referrer",
						className: "w-full max-h-[420px] object-cover rounded-xl border border-[#E5E1D8]"
					}), imgOnlyMatch[1] && /* @__PURE__ */ jsx("figcaption", {
						className: "mt-2 text-xs text-[#6B665D]",
						children: imgOnlyMatch[1]
					})]
				}, `fig-${blocks.length}`));
				i++;
				continue;
			}
		}
		const paraLines = [];
		while (i < lines.length && lines[i].trim() !== "" && !/^(#{1,4}\s+|>\s?|[-*]\s+|\d+\.\s+|```|(-{3,}|\*{3,})$)/.test(lines[i].trim())) {
			paraLines.push(lines[i].trim());
			i++;
		}
		const applyDropCap = variant === "editorial" && !seenFirstParagraph;
		seenFirstParagraph = true;
		const dropCapClass = applyDropCap ? "first-letter:text-5xl first-letter:font-serif first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-none first-letter:text-[#161615]" : "";
		blocks.push(/* @__PURE__ */ jsx("p", {
			className: `${bodyTextClass} ${dropCapClass}`,
			children: preserveLineBreaks ? paraLines.map((line, lineIdx) => /* @__PURE__ */ jsxs(React.Fragment, { children: [lineIdx > 0 && /* @__PURE__ */ jsx("br", {}), renderInline(line, {
				onNavigatePath,
				tone
			})] }, lineIdx)) : renderInline(paraLines.join(" "), {
				onNavigatePath,
				tone
			})
		}, `p-${blocks.length}`));
	}
	return /* @__PURE__ */ jsx("div", {
		className: `space-y-4 ${className}`,
		children: blocks
	});
};
var SITE_NAME = "h1 Publishing";
var DEFAULT_TITLE = "h1 Publishing — Independent Literary Publishing House";
var DEFAULT_DESCRIPTION = "Independent literary publishing house at h1publishing.com presenting architectural monographs, botanical field editions, critical essays, and coastal fiction.";
var DEFAULT_SOCIAL_IMAGE_PATH = "/src/assets/images/promo_autumn_press_1796549210498.jpg";
function trimSeoTitle(rawTitle, maxLength = 50) {
	const cleaned = (rawTitle || "").replace(/\s+/g, " ").trim();
	if (!cleaned) return "";
	if (cleaned.length <= maxLength) return cleaned;
	if (maxLength <= 1) return cleaned.slice(0, maxLength);
	const sliceLimit = maxLength - 1;
	const candidate = cleaned.slice(0, sliceLimit);
	const lastSpace = candidate.lastIndexOf(" ");
	return `${lastSpace >= Math.floor(sliceLimit * .55) ? candidate.slice(0, lastSpace).trimEnd() : candidate.trimEnd()}…`;
}
function readConfiguredOrigin() {
	try {
		const fromVite = {
			"BASE_URL": "/",
			"DEV": false,
			"MODE": "production",
			"PROD": true,
			"SSR": true,
			"VITE_CANONICAL_ORIGIN": "https://h1publishing.com"
		}.VITE_CANONICAL_ORIGIN;
		const fromNode = typeof process !== "undefined" && process.env ? process.env.VITE_CANONICAL_ORIGIN || process.env.APP_URL : void 0;
		const configured = (fromVite || fromNode || "").trim().replace(/\/+$/, "");
		if (configured && /^https?:\/\//i.test(configured)) return new URL(configured).origin;
	} catch {}
	return "";
}
function getSiteOrigin(explicitOrigin) {
	const configured = readConfiguredOrigin();
	if (configured) return configured;
	if (explicitOrigin && /^https?:\/\//i.test(explicitOrigin)) try {
		return new URL(explicitOrigin).origin;
	} catch {}
	if (typeof window !== "undefined") return window.location.origin;
	return "";
}
function toAbsoluteUrl(urlOrPath, explicitOrigin) {
	const origin = getSiteOrigin(explicitOrigin);
	const safeUrl = sanitizeImageUrl(urlOrPath);
	if (!safeUrl || safeUrl.startsWith("plate://")) return `${origin}${DEFAULT_SOCIAL_IMAGE_PATH}`;
	if (/^https?:\/\//i.test(safeUrl)) return safeUrl;
	if (safeUrl.startsWith("/")) return `${origin}${safeUrl}`;
	return `${origin}${DEFAULT_SOCIAL_IMAGE_PATH}`;
}
function normalizeDescription(text, fallback = DEFAULT_DESCRIPTION) {
	return stripMarkdownSyntax(text || "") || fallback;
}
function buildRouteSeo({ view, selectedBook, selectedAuthorSlug, books, pathname, origin }) {
	const siteOrigin = getSiteOrigin(origin);
	const normalizedPath = ((pathname ?? (typeof window !== "undefined" ? window.location.pathname : "/")).split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
	const canonicalUrl = `${siteOrigin}${normalizedPath === "/index.html" ? "/" : normalizedPath}`;
	if (view === "product" && selectedBook) {
		const fullBookTitle = selectedBook.title.trim() || DEFAULT_TITLE;
		const seoBookTitle = trimSeoTitle(fullBookTitle, 50);
		const bookDescription = normalizeDescription(selectedBook.heroSubtitle?.trim() || selectedBook.description);
		const imageUrl = toAbsoluteUrl(selectedBook.images.find((img) => Boolean(img) && !img.startsWith("plate://")) || DEFAULT_SOCIAL_IMAGE_PATH, origin);
		const pubYear = selectedBook.publicationYear || 2026;
		const authorName = selectedBook.author?.trim() || "h1 Editorial";
		const publisherName = selectedBook.publisher?.trim() || SITE_NAME;
		const jsonLd = {
			"@context": "https://schema.org",
			"@type": "Book",
			name: fullBookTitle,
			description: bookDescription,
			url: canonicalUrl,
			image: imageUrl,
			genre: selectedBook.category,
			datePublished: String(pubYear),
			author: {
				"@type": "Person",
				name: authorName
			},
			publisher: {
				"@type": "Organization",
				name: publisherName
			}
		};
		if (selectedBook.isbn?.trim()) jsonLd.isbn = selectedBook.isbn.trim();
		if (selectedBook.pages) jsonLd.numberOfPages = selectedBook.pages;
		if (selectedBook.format) {
			const lowerFmt = selectedBook.format.toLowerCase();
			if (lowerFmt.includes("hardcover") || lowerFmt.includes("linen") || lowerFmt.includes("buckram") || lowerFmt.includes("cloth")) jsonLd.bookFormat = "https://schema.org/Hardcover";
			else if (lowerFmt.includes("paperback")) jsonLd.bookFormat = "https://schema.org/Paperback";
		}
		return {
			title: seoBookTitle,
			description: bookDescription,
			canonicalUrl,
			ogType: "book",
			ogSiteName: SITE_NAME,
			ogUrl: canonicalUrl,
			ogTitle: seoBookTitle,
			ogDescription: bookDescription,
			ogImage: imageUrl,
			bookAuthor: authorName,
			bookIsbn: selectedBook.isbn?.trim() || void 0,
			bookReleaseDate: String(pubYear),
			jsonLd
		};
	}
	let pageTitle = DEFAULT_TITLE;
	let pageDescription = DEFAULT_DESCRIPTION;
	if (view === "books") {
		pageTitle = "Publications Archive — h1 Publishing";
		pageDescription = "Browse the complete alphabetical archive of architectural monographs, botanical field editions, critical essays, and fiction from h1 Publishing.";
	} else if ((view === "author" || view === "contact") && selectedAuthorSlug) {
		const authorName = books.find((b) => slugifyAuthorName(b.author?.trim() || "h1 Editorial") === selectedAuthorSlug)?.author?.trim() || "h1 Editorial";
		const bioMeta = AUTHOR_BIOS[authorName];
		pageTitle = `${authorName} — Author Profile | h1 Publishing`;
		pageDescription = bioMeta ? normalizeDescription(bioMeta.bio) : `Explore published monographs and author profile for ${authorName} at h1 Publishing.`;
	} else if (view === "contact" || view === "authors") {
		pageTitle = "Contact & Authors — h1 Publishing";
		pageDescription = "Connect with h1 Publishing and meet the architects, botanists, essayists, and novelists behind our editions.";
	} else if (view === "news") {
		pageTitle = "Press News & Releases — h1 Publishing";
		pageDescription = "New book releases, archival printing dispatches, and publishing announcements from h1 Publishing.";
	} else if (view === "about") {
		pageTitle = "About h1 Publishing — Independent Literary Press";
		pageDescription = "Discover h1 Publishing, our Smyth-sewn archival binding standards, editorial contact details, and archival colophon.";
	} else if (view === "terms") {
		pageTitle = "Terms & Conditions — h1 Publishing";
		pageDescription = "Terms and conditions governing use of h1 Publishing digital editions, reader accounts, and editorial content.";
	} else if (view === "account") {
		pageTitle = "Account — h1 Publishing";
		pageDescription = "Sign in to manage your h1 Publishing reader profile.";
	} else if (view === "admin") {
		pageTitle = "Editorial Admin — h1 Publishing";
		pageDescription = "Manage publications, home carousel selection, release news, and settings for h1 Publishing.";
	} else if (view === "product" && !selectedBook) {
		pageTitle = "Publication Not Found — h1 Publishing";
		pageDescription = "Explore our catalog of independent literary editions at h1 Publishing.";
	}
	const defaultImageUrl = toAbsoluteUrl(DEFAULT_SOCIAL_IMAGE_PATH, origin);
	return {
		title: pageTitle,
		description: pageDescription,
		canonicalUrl,
		ogType: "website",
		ogSiteName: SITE_NAME,
		ogUrl: canonicalUrl,
		ogTitle: pageTitle,
		ogDescription: pageDescription,
		ogImage: defaultImageUrl,
		jsonLd: {
			"@context": "https://schema.org",
			"@type": "Organization",
			name: SITE_NAME,
			url: siteOrigin,
			description: DEFAULT_DESCRIPTION
		}
	};
}
function escapeHtmlAttr(value) {
	return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function escapeHtmlText(value) {
	return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function serializeSafeJsonForHtml(data) {
	return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function renderSeoHeadTags(seo) {
	const tags = [
		`<title>${escapeHtmlText(seo.title)}</title>`,
		`<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`,
		`<meta property="og:title" content="${escapeHtmlAttr(seo.ogTitle)}" />`,
		`<meta property="og:description" content="${escapeHtmlAttr(seo.ogDescription)}" />`,
		`<meta property="og:type" content="${escapeHtmlAttr(seo.ogType)}" />`,
		`<meta property="og:site_name" content="${escapeHtmlAttr(seo.ogSiteName)}" />`,
		`<meta property="og:url" content="${escapeHtmlAttr(seo.ogUrl)}" />`,
		`<meta property="og:image" content="${escapeHtmlAttr(seo.ogImage)}" />`
	];
	if (seo.bookAuthor) tags.push(`<meta property="book:author" content="${escapeHtmlAttr(seo.bookAuthor)}" />`);
	if (seo.bookIsbn) tags.push(`<meta property="book:isbn" content="${escapeHtmlAttr(seo.bookIsbn)}" />`);
	if (seo.bookReleaseDate) tags.push(`<meta property="book:release_date" content="${escapeHtmlAttr(seo.bookReleaseDate)}" />`);
	tags.push(`<meta name="twitter:card" content="summary_large_image" />`, `<meta name="twitter:title" content="${escapeHtmlAttr(seo.ogTitle)}" />`, `<meta name="twitter:description" content="${escapeHtmlAttr(seo.ogDescription)}" />`, `<meta name="twitter:image" content="${escapeHtmlAttr(seo.ogImage)}" />`, `<link rel="canonical" href="${escapeHtmlAttr(seo.canonicalUrl)}" />`, `<script id="h1-seo-jsonld" type="application/ld+json">${serializeSafeJsonForHtml(seo.jsonLd)}<\/script>`);
	return tags.join("\n    ");
}
function upsertMetaTag(attrName, attrValue, content) {
	if (typeof document === "undefined") return;
	const selector = `meta[${attrName}="${attrValue}"]`;
	const existing = document.head.querySelector(selector);
	if (!content) {
		if (existing) existing.remove();
		return;
	}
	if (existing) {
		existing.setAttribute("content", content);
		return;
	}
	const meta = document.createElement("meta");
	meta.setAttribute(attrName, attrValue);
	meta.setAttribute("content", content);
	document.head.appendChild(meta);
}
function upsertCanonicalLink(href) {
	if (typeof document === "undefined") return;
	let link = document.head.querySelector("link[rel=\"canonical\"]");
	if (!link) {
		link = document.createElement("link");
		link.setAttribute("rel", "canonical");
		document.head.appendChild(link);
	}
	link.setAttribute("href", href);
}
function upsertJsonLd(data) {
	if (typeof document === "undefined") return;
	document.head.querySelectorAll("script#h1-seo-jsonld, script[type=\"application/ld+json\"]").forEach((node) => node.remove());
	const script = document.createElement("script");
	script.id = "h1-seo-jsonld";
	script.type = "application/ld+json";
	script.textContent = JSON.stringify(data);
	document.head.appendChild(script);
}
function applyRouteSeo(params) {
	if (typeof document === "undefined" || typeof window === "undefined") return;
	const seo = buildRouteSeo(params);
	document.title = seo.title;
	upsertMetaTag("name", "description", seo.description);
	upsertMetaTag("property", "og:type", seo.ogType);
	upsertMetaTag("property", "og:site_name", seo.ogSiteName);
	upsertMetaTag("property", "og:url", seo.ogUrl);
	upsertMetaTag("property", "og:title", seo.ogTitle);
	upsertMetaTag("property", "og:description", seo.ogDescription);
	upsertMetaTag("property", "og:image", seo.ogImage);
	upsertMetaTag("property", "book:author", seo.bookAuthor);
	upsertMetaTag("property", "book:isbn", seo.bookIsbn);
	upsertMetaTag("property", "book:release_date", seo.bookReleaseDate);
	upsertMetaTag("name", "twitter:card", "summary_large_image");
	upsertMetaTag("name", "twitter:title", seo.ogTitle);
	upsertMetaTag("name", "twitter:description", seo.ogDescription);
	upsertMetaTag("name", "twitter:image", seo.ogImage);
	upsertCanonicalLink(seo.canonicalUrl);
	upsertJsonLd(seo.jsonLd);
}
// src/components/BookImage.tsx
function safeDecode(segment, fallback) {
	try {
		return decodeURIComponent(segment || fallback);
	} catch {
		return fallback;
	}
}
function parsePlateUri(uri) {
	const parts = uri.replace("plate://", "").split("/");
	const kind = parts[0] || "cover";
	const title = safeDecode(parts[1], "h1 Monograph");
	const subtitle = safeDecode(parts[2], "h1 Publishing");
	const extra = safeDecode(parts[3], "240");
	const rawHex = (parts[3] || "1F2421").replace(/[^0-9a-fA-F]/g, "");
	return {
		kind,
		title,
		subtitle,
		hex: `#${rawHex.length === 6 ? rawHex : "1F2421"}`,
		extra
	};
}
var BookImage = ({ src, alt, className = "w-full h-full object-cover", priority = false }) => {
	const [hasError, setHasError] = useState(false);
	const safeSrc = sanitizeImageUrl(src);
	if (safeSrc.startsWith("plate://")) {
		const { kind, title, subtitle, hex, extra } = parsePlateUri(safeSrc);
		if (kind === "spread") return /* @__PURE__ */ jsx("div", {
			className: `relative flex items-center justify-center bg-[#EFECE5] p-6 select-none overflow-hidden ${className}`,
			"aria-label": alt,
			children: /* @__PURE__ */ jsxs("div", {
				className: "w-full h-full max-h-[92%] bg-[#FCFBF7] border border-[#DDD7CB] shadow-sm grid grid-cols-2 rounded-xs overflow-hidden",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "p-5 sm:p-7 border-r border-[#E6E0D4] flex flex-col justify-between bg-[#FAF8F2]",
					children: [
						/* @__PURE__ */ jsx("span", {
							className: "text-[10px] font-mono tracking-widest uppercase text-[#7A756B]",
							children: "h1 Publishing · Plate I"
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "my-auto space-y-2",
							children: [
								/* @__PURE__ */ jsx("div", { className: "w-10 h-px bg-[#B83B28]" }),
								/* @__PURE__ */ jsx("p", {
									className: "font-serif text-base sm:text-lg leading-snug text-[#161615] font-medium",
									children: title
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-xs text-[#6B665D]",
									children: subtitle
								})
							]
						}),
						/* @__PURE__ */ jsx("span", {
							className: "text-[10px] font-mono text-[#8A8479] tabular-nums",
							children: "iv"
						})
					]
				}), /* @__PURE__ */ jsxs("div", {
					className: "p-5 sm:p-7 flex flex-col justify-between bg-[#FCFBF7]",
					children: [
						/* @__PURE__ */ jsx("span", {
							className: "text-[10px] font-mono tracking-widest uppercase text-[#7A756B] text-right",
							children: "Archival Edition"
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "my-auto space-y-2.5",
							children: [/* @__PURE__ */ jsx("div", {
								className: "w-full aspect-[4/3] rounded-xs border border-[#E6E0D4] flex items-center justify-center",
								style: { backgroundColor: hex },
								children: /* @__PURE__ */ jsxs("svg", {
									viewBox: "0 0 80 60",
									className: "w-16 h-12 text-[#FAF8F2]/80",
									fill: "none",
									stroke: "currentColor",
									strokeWidth: "1.2",
									children: [
										/* @__PURE__ */ jsx("rect", {
											x: "10",
											y: "10",
											width: "60",
											height: "40"
										}),
										/* @__PURE__ */ jsx("line", {
											x1: "10",
											y1: "24",
											x2: "70",
											y2: "24"
										}),
										/* @__PURE__ */ jsx("line", {
											x1: "34",
											y1: "10",
											x2: "34",
											y2: "50"
										}),
										/* @__PURE__ */ jsx("circle", {
											cx: "52",
											cy: "37",
											r: "7"
										})
									]
								})
							}), /* @__PURE__ */ jsx("p", {
								className: "text-[11px] leading-relaxed text-[#5A5751]",
								children: "Printed on 120gsm uncoated archival cotton paper with Smyth-sewn lay-flat signatures."
							})]
						}),
						/* @__PURE__ */ jsx("span", {
							className: "text-[10px] font-mono text-[#8A8479] text-right tabular-nums",
							children: "12"
						})
					]
				})]
			})
		});
		if (kind === "colophon") return /* @__PURE__ */ jsx("div", {
			className: `relative flex items-center justify-center bg-[#F3F1EC] p-6 select-none overflow-hidden ${className}`,
			"aria-label": alt,
			children: /* @__PURE__ */ jsxs("div", {
				className: "w-full h-full border border-[#DFDBD0] bg-[#FAF8F4] p-6 sm:p-8 flex flex-col justify-between",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "flex items-center justify-between text-[11px] font-mono text-[#736E65]",
						children: [/* @__PURE__ */ jsx("span", { children: "COLOPHON SPECIMEN" }), /* @__PURE__ */ jsx("span", { children: "h1 PRESS" })]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "space-y-4 my-auto",
						children: [
							/* @__PURE__ */ jsx("div", { className: "h-px w-12 bg-[#161615]" }),
							/* @__PURE__ */ jsx("h4", {
								className: "font-serif text-xl sm:text-2xl text-[#161615] leading-tight",
								children: title
							}),
							/* @__PURE__ */ jsxs("dl", {
								className: "grid grid-cols-2 gap-y-2 text-xs border-t border-[#E5E1D8] pt-3",
								children: [
									/* @__PURE__ */ jsx("dt", {
										className: "text-[#736E65]",
										children: "ISBN"
									}),
									/* @__PURE__ */ jsx("dd", {
										className: "font-mono text-[#161615] tabular-nums",
										children: subtitle
									}),
									/* @__PURE__ */ jsx("dt", {
										className: "text-[#736E65]",
										children: "Extent"
									}),
									/* @__PURE__ */ jsxs("dd", {
										className: "font-mono text-[#161615] tabular-nums",
										children: [extra, " pages"]
									}),
									/* @__PURE__ */ jsx("dt", {
										className: "text-[#736E65]",
										children: "Paper"
									}),
									/* @__PURE__ */ jsx("dd", {
										className: "text-[#161615]",
										children: "Munken Pure 120gsm"
									}),
									/* @__PURE__ */ jsx("dt", {
										className: "text-[#736E65]",
										children: "Binding"
									}),
									/* @__PURE__ */ jsx("dd", {
										className: "text-[#161615]",
										children: "Smyth-sewn linen"
									})
								]
							})
						]
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-[11px] text-[#736E65]",
						children: "Typeset in Fraunces & Plus Jakarta Sans · h1publishing.com"
					})
				]
			})
		});
		return /* @__PURE__ */ jsx("div", {
			className: `relative flex items-center justify-center bg-[#EFECE5] p-6 select-none overflow-hidden ${className}`,
			"aria-label": alt,
			children: /* @__PURE__ */ jsxs("div", {
				className: "relative w-[70%] h-[88%] rounded-r-sm shadow-[8px_12px_24px_rgba(20,20,19,0.16)] flex flex-col justify-between p-5 sm:p-6 text-[#FAF8F4] border-l-4 border-black/25",
				style: { backgroundColor: hex },
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "flex items-center justify-between text-[10px] font-mono tracking-widest uppercase opacity-75",
						children: [/* @__PURE__ */ jsx("span", { children: "h1 Publishing" }), /* @__PURE__ */ jsx("span", { children: "First Ed." })]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "my-auto space-y-3",
						children: [/* @__PURE__ */ jsx("div", { className: "w-8 h-px bg-[#FAF8F4]/50" }), /* @__PURE__ */ jsx("p", {
							className: "font-serif text-lg sm:text-xl leading-snug font-medium",
							children: title
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "border-t border-white/15 pt-3 flex items-center justify-between text-xs opacity-90",
						children: [/* @__PURE__ */ jsx("span", {
							className: "truncate",
							children: subtitle
						}), /* @__PURE__ */ jsx("span", {
							className: "font-mono text-[10px] opacity-70",
							children: "h1"
						})]
					})
				]
			})
		});
	}
	if (hasError || !safeSrc) return /* @__PURE__ */ jsxs("div", {
		className: `flex flex-col items-center justify-center bg-[#F3F1EC] text-[#5A5751] p-6 text-center ${className}`,
		role: "img",
		"aria-label": alt,
		children: [/* @__PURE__ */ jsx(BookOpen, {
			className: "w-7 h-7 mb-2 text-[#8A8479]",
			strokeWidth: 1.5
		}), /* @__PURE__ */ jsx("span", {
			className: "font-serif text-sm text-[#161615] line-clamp-2",
			children: alt
		})]
	});
	return /* @__PURE__ */ jsx("img", {
		src: safeSrc,
		alt,
		referrerPolicy: "no-referrer",
		loading: priority ? "eager" : "lazy",
		onError: () => setHasError(true),
		className
	});
};
// src/components/AdminPortal.tsx
var EMPTY_FORM_STATE = {
	title: "",
	slug: "",
	description: "",
	regularPriceStr: "48",
	offerPriceStr: "38",
	category: DEFAULT_CATEGORIES[0],
	images: [],
	isActive: true,
	author: "",
	language: "",
	isbn: "",
	format: "Linen Hardcover",
	pagesStr: "240",
	publicationYearStr: "2026",
	publisher: "h1 Publishing",
	amazonUrl: "",
	secondaryUrl: "",
	buyLinks: [],
	showProductionSpecs: true,
	productionSpecs: DEFAULT_PRODUCTION_SPECS.map((item) => ({ ...item })),
	heroEyebrow: "",
	heroTagline: "",
	heroSubtitle: "",
	heroScrim: "default",
	heroBackgroundImage: "",
	heroPageImage: "",
	heroCoverImage: ""
};
function formatErrorMessage(err, fallback) {
	if (!(err instanceof Error)) return fallback;
	try {
		const parsed = JSON.parse(err.message);
		if (parsed && typeof parsed.error === "string") return `${parsed.error}${parsed.path ? ` (${parsed.path})` : ""}`;
	} catch {}
	return err.message || fallback;
}
var EMPTY_NEWS_FORM = {
	title: "",
	publishedDate: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
	summary: "",
	coverImage: "",
	markdownContent: `## New Release Announcement\n\nWrite your release dispatch in **Markdown** here.\n\n### Highlights\n- Edition format and archival paper details\n- Link directly to [All Editions](/books)\n`,
	isPublished: true
};
var AdminPortal = ({ currentUser, isAdmin, authLoading, products, hasCloudProducts, newsPosts, hasCloudNews, storefrontSettings, initialTab = "catalog", onSignInGoogle, onSignOut, onRefreshCatalog, onSeedCatalog, onRefreshNews, onSeedNews, onSettingsUpdated }) => {
	const [activeTab, setActiveTab] = useState(initialTab);
	const [editingId, setEditingId] = useState(null);
	const [formOpen, setFormOpen] = useState(false);
	const [form, setForm] = useState(EMPTY_FORM_STATE);
	const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
	const [newImageUrl, setNewImageUrl] = useState("");
	const [uploadingImage, setUploadingImage] = useState(false);
	const [uploadingHeroSlot, setUploadingHeroSlot] = useState(null);
	const [uploadingNewsImage, setUploadingNewsImage] = useState(false);
	const coverFileInputRef = React.useRef(null);
	const heroBgInputRef = React.useRef(null);
	const heroPageInputRef = React.useRef(null);
	const heroCoverInputRef = React.useRef(null);
	const newsCoverInputRef = React.useRef(null);
	const [saving, setSaving] = useState(false);
	const [signingIn, setSigningIn] = useState(false);
	const [seeding, setSeeding] = useState(false);
	const [feedback, setFeedback] = useState(null);
	const [errorMsg, setErrorMsg] = useState(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState(null);
	const [newsEditingId, setNewsEditingId] = useState(null);
	const [newsFormOpen, setNewsFormOpen] = useState(false);
	const [newsForm, setNewsForm] = useState(EMPTY_NEWS_FORM);
	const [newsEditorMode, setNewsEditorMode] = useState("split");
	const [savingNews, setSavingNews] = useState(false);
	const [seedingNews, setSeedingNews] = useState(false);
	const [confirmDeleteNewsId, setConfirmDeleteNewsId] = useState(null);
	const markdownTextareaRef = React.useRef(null);
	const [termsEditorMode, setTermsEditorMode] = useState("split");
	const termsTextareaRef = React.useRef(null);
	const [usersList, setUsersList] = useState([]);
	const [adminsList, setAdminsList] = useState([]);
	const [usersLoading, setUsersLoading] = useState(false);
	const [manualAdminUid, setManualAdminUid] = useState("");
	const [manualAdminEmail, setManualAdminEmail] = useState("");
	const [roleUpdatingUid, setRoleUpdatingUid] = useState(null);
	const [carouselDraftIds, setCarouselDraftIds] = useState(storefrontSettings.carouselBookIds || []);
	const [savingAll, setSavingAll] = useState(false);
	const [savingOrder, setSavingOrder] = useState(false);
	const [diagnosing, setDiagnosing] = useState(false);
	const [writeDiagnostic, setWriteDiagnostic] = useState(null);
	const skipNextDraftSyncRef = React.useRef(false);
	const [settingsForm, setSettingsForm] = useState({
		directBagEnabled: false,
		amazonEnabled: storefrontSettings.amazonEnabled,
		amazonLabel: storefrontSettings.amazonLabel,
		amazonUrlTemplate: storefrontSettings.amazonUrlTemplate,
		secondaryEnabled: storefrontSettings.secondaryEnabled,
		secondaryLabel: storefrontSettings.secondaryLabel,
		secondaryUrlTemplate: storefrontSettings.secondaryUrlTemplate,
		contactEmail: storefrontSettings.contactEmail,
		instagramEnabled: storefrontSettings.instagramEnabled,
		instagramUrl: storefrontSettings.instagramUrl,
		twitterEnabled: storefrontSettings.twitterEnabled,
		twitterUrl: storefrontSettings.twitterUrl,
		youtubeEnabled: storefrontSettings.youtubeEnabled,
		youtubeUrl: storefrontSettings.youtubeUrl,
		facebookEnabled: storefrontSettings.facebookEnabled,
		facebookUrl: storefrontSettings.facebookUrl,
		linkedinEnabled: storefrontSettings.linkedinEnabled,
		linkedinUrl: storefrontSettings.linkedinUrl,
		threadsEnabled: storefrontSettings.threadsEnabled,
		threadsUrl: storefrontSettings.threadsUrl,
		tiktokEnabled: storefrontSettings.tiktokEnabled,
		tiktokUrl: storefrontSettings.tiktokUrl,
		pinterestEnabled: storefrontSettings.pinterestEnabled,
		pinterestUrl: storefrontSettings.pinterestUrl,
		mastodonEnabled: storefrontSettings.mastodonEnabled,
		mastodonUrl: storefrontSettings.mastodonUrl,
		heroStyle: storefrontSettings.heroStyle,
		heroScrim: storefrontSettings.heroScrim,
		heroExploreLabel: storefrontSettings.heroExploreLabel,
		heroExploreAction: storefrontSettings.heroExploreAction,
		heroShowAuthorBtn: storefrontSettings.heroShowAuthorBtn,
		heroAuthorBtnLabel: storefrontSettings.heroAuthorBtnLabel,
		heroShowMoreBtn: storefrontSettings.heroShowMoreBtn,
		heroMoreBtnLabel: !storefrontSettings.heroMoreBtnLabel || storefrontSettings.heroMoreBtnLabel === "More Publications" ? "Buy Book" : storefrontSettings.heroMoreBtnLabel,
		heroShowMeta: storefrontSettings.heroShowMeta,
		heroShowDescription: storefrontSettings.heroShowDescription,
		carouselBookIds: storefrontSettings.carouselBookIds || [],
		homeCategoryOrder: storefrontSettings.homeCategoryOrder || [],
		homeNewsletterEnabled: storefrontSettings.homeNewsletterEnabled,
		homeNewsletterEyebrow: storefrontSettings.homeNewsletterEyebrow,
		homeNewsletterTitle: storefrontSettings.homeNewsletterTitle,
		homeNewsletterDescription: storefrontSettings.homeNewsletterDescription,
		homeNewsletterCtaLabel: storefrontSettings.homeNewsletterCtaLabel,
		homeNewsletterNewsId: storefrontSettings.homeNewsletterNewsId,
		homeNewsletterPosition: storefrontSettings.homeNewsletterPosition,
		footerBrandTitle: storefrontSettings.footerBrandTitle,
		footerTagline: storefrontSettings.footerTagline,
		footerShowNav: storefrontSettings.footerShowNav,
		footerNavLinks: (storefrontSettings.footerNavLinks || DEFAULT_FOOTER_NAV_LINKS).map((item) => ({ ...item })),
		footerShowColumns: storefrontSettings.footerShowColumns,
		footerColumns: (storefrontSettings.footerColumns || DEFAULT_FOOTER_COLUMNS).map((item) => ({ ...item })),
		footerShowSocial: storefrontSettings.footerShowSocial,
		footerCopyright: storefrontSettings.footerCopyright,
		termsEnabled: storefrontSettings.termsEnabled,
		termsRequiredForNewUsers: storefrontSettings.termsRequiredForNewUsers,
		termsTitle: storefrontSettings.termsTitle,
		termsContent: storefrontSettings.termsContent,
		termsVersion: storefrontSettings.termsVersion,
		termsUpdatedDate: storefrontSettings.termsUpdatedDate
	});
	const hasUnsavedStorefrontChanges = useMemo(() => {
		if (JSON.stringify(storefrontSettings.carouselBookIds || []) !== JSON.stringify(carouselDraftIds || [])) return true;
		if (JSON.stringify(storefrontSettings.homeCategoryOrder || []) !== JSON.stringify(settingsForm.homeCategoryOrder || [])) return true;
		if (JSON.stringify(storefrontSettings.footerNavLinks || []) !== JSON.stringify(settingsForm.footerNavLinks || [])) return true;
		if (JSON.stringify(storefrontSettings.footerColumns || []) !== JSON.stringify(settingsForm.footerColumns || [])) return true;
		return [
			"amazonEnabled",
			"amazonLabel",
			"amazonUrlTemplate",
			"secondaryEnabled",
			"secondaryLabel",
			"secondaryUrlTemplate",
			"contactEmail",
			"instagramEnabled",
			"instagramUrl",
			"twitterEnabled",
			"twitterUrl",
			"youtubeEnabled",
			"youtubeUrl",
			"facebookEnabled",
			"facebookUrl",
			"linkedinEnabled",
			"linkedinUrl",
			"threadsEnabled",
			"threadsUrl",
			"tiktokEnabled",
			"tiktokUrl",
			"pinterestEnabled",
			"pinterestUrl",
			"mastodonEnabled",
			"mastodonUrl",
			"heroStyle",
			"heroScrim",
			"heroExploreLabel",
			"heroExploreAction",
			"heroShowAuthorBtn",
			"heroAuthorBtnLabel",
			"heroShowMoreBtn",
			"heroMoreBtnLabel",
			"heroShowMeta",
			"heroShowDescription",
			"homeNewsletterEnabled",
			"homeNewsletterEyebrow",
			"homeNewsletterTitle",
			"homeNewsletterDescription",
			"homeNewsletterCtaLabel",
			"homeNewsletterNewsId",
			"homeNewsletterPosition",
			"footerBrandTitle",
			"footerTagline",
			"footerShowNav",
			"footerShowColumns",
			"footerShowSocial",
			"footerCopyright",
			"termsEnabled",
			"termsRequiredForNewUsers",
			"termsTitle",
			"termsContent",
			"termsVersion",
			"termsUpdatedDate"
		].some((key) => settingsForm[key] !== storefrontSettings[key]);
	}, [
		settingsForm,
		carouselDraftIds,
		storefrontSettings
	]);
	useEffect(() => {
		setActiveTab(initialTab);
	}, [initialTab]);
	useEffect(() => {
		if (skipNextDraftSyncRef.current) {
			skipNextDraftSyncRef.current = false;
			setSettingsForm((prev) => ({
				...prev,
				homeCategoryOrder: storefrontSettings.homeCategoryOrder || []
			}));
			return;
		}
		setCarouselDraftIds(storefrontSettings.carouselBookIds || []);
		setSettingsForm({
			directBagEnabled: false,
			amazonEnabled: storefrontSettings.amazonEnabled,
			amazonLabel: storefrontSettings.amazonLabel,
			amazonUrlTemplate: storefrontSettings.amazonUrlTemplate,
			secondaryEnabled: storefrontSettings.secondaryEnabled,
			secondaryLabel: storefrontSettings.secondaryLabel,
			secondaryUrlTemplate: storefrontSettings.secondaryUrlTemplate,
			contactEmail: storefrontSettings.contactEmail,
			instagramEnabled: storefrontSettings.instagramEnabled,
			instagramUrl: storefrontSettings.instagramUrl,
			twitterEnabled: storefrontSettings.twitterEnabled,
			twitterUrl: storefrontSettings.twitterUrl,
			youtubeEnabled: storefrontSettings.youtubeEnabled,
			youtubeUrl: storefrontSettings.youtubeUrl,
			facebookEnabled: storefrontSettings.facebookEnabled,
			facebookUrl: storefrontSettings.facebookUrl,
			linkedinEnabled: storefrontSettings.linkedinEnabled,
			linkedinUrl: storefrontSettings.linkedinUrl,
			threadsEnabled: storefrontSettings.threadsEnabled,
			threadsUrl: storefrontSettings.threadsUrl,
			tiktokEnabled: storefrontSettings.tiktokEnabled,
			tiktokUrl: storefrontSettings.tiktokUrl,
			pinterestEnabled: storefrontSettings.pinterestEnabled,
			pinterestUrl: storefrontSettings.pinterestUrl,
			mastodonEnabled: storefrontSettings.mastodonEnabled,
			mastodonUrl: storefrontSettings.mastodonUrl,
			heroStyle: storefrontSettings.heroStyle,
			heroScrim: storefrontSettings.heroScrim,
			heroExploreLabel: storefrontSettings.heroExploreLabel,
			heroExploreAction: storefrontSettings.heroExploreAction,
			heroShowAuthorBtn: storefrontSettings.heroShowAuthorBtn,
			heroAuthorBtnLabel: storefrontSettings.heroAuthorBtnLabel,
			heroShowMoreBtn: storefrontSettings.heroShowMoreBtn,
			heroMoreBtnLabel: !storefrontSettings.heroMoreBtnLabel || storefrontSettings.heroMoreBtnLabel === "More Publications" ? "Buy Book" : storefrontSettings.heroMoreBtnLabel,
			heroShowMeta: storefrontSettings.heroShowMeta,
			heroShowDescription: storefrontSettings.heroShowDescription,
			carouselBookIds: storefrontSettings.carouselBookIds || [],
			homeCategoryOrder: storefrontSettings.homeCategoryOrder || [],
			homeNewsletterEnabled: storefrontSettings.homeNewsletterEnabled,
			homeNewsletterEyebrow: storefrontSettings.homeNewsletterEyebrow,
			homeNewsletterTitle: storefrontSettings.homeNewsletterTitle,
			homeNewsletterDescription: storefrontSettings.homeNewsletterDescription,
			homeNewsletterCtaLabel: storefrontSettings.homeNewsletterCtaLabel,
			homeNewsletterNewsId: storefrontSettings.homeNewsletterNewsId,
			homeNewsletterPosition: storefrontSettings.homeNewsletterPosition,
			footerBrandTitle: storefrontSettings.footerBrandTitle,
			footerTagline: storefrontSettings.footerTagline,
			footerShowNav: storefrontSettings.footerShowNav,
			footerNavLinks: (storefrontSettings.footerNavLinks || DEFAULT_FOOTER_NAV_LINKS).map((item) => ({ ...item })),
			footerShowColumns: storefrontSettings.footerShowColumns,
			footerColumns: (storefrontSettings.footerColumns || DEFAULT_FOOTER_COLUMNS).map((item) => ({ ...item })),
			footerShowSocial: storefrontSettings.footerShowSocial,
			footerCopyright: storefrontSettings.footerCopyright,
			termsEnabled: storefrontSettings.termsEnabled,
			termsRequiredForNewUsers: storefrontSettings.termsRequiredForNewUsers,
			termsTitle: storefrontSettings.termsTitle,
			termsContent: storefrontSettings.termsContent,
			termsVersion: storefrontSettings.termsVersion,
			termsUpdatedDate: storefrontSettings.termsUpdatedDate
		});
	}, [storefrontSettings]);
	const suggestedCategories = useMemo(() => {
		const set = new Set(DEFAULT_CATEGORIES);
		for (const p of products) if (p.category && p.category.trim()) set.add(p.category.trim());
		return Array.from(set);
	}, [products]);
	const orderedHomeCategories = useMemo(() => {
		const categoryCounts = /* @__PURE__ */ new Map();
		for (const p of products) {
			const raw = (p.category || "").trim();
			if (!raw) continue;
			const key = raw.toLowerCase();
			const existing = categoryCounts.get(key);
			if (existing) {
				existing.total += 1;
				if (p.isActive) existing.active += 1;
			} else categoryCounts.set(key, {
				label: raw,
				active: p.isActive ? 1 : 0,
				total: 1
			});
		}
		if (categoryCounts.size === 0) for (const cat of DEFAULT_CATEGORIES) categoryCounts.set(cat.toLowerCase(), {
			label: cat,
			active: 0,
			total: 0
		});
		const allEntries = Array.from(categoryCounts.values());
		const order = settingsForm.homeCategoryOrder || [];
		if (order.length === 0) return allEntries;
		const rank = /* @__PURE__ */ new Map();
		order.forEach((c, idx) => {
			const key = c.trim().toLowerCase();
			if (key && !rank.has(key)) rank.set(key, idx);
		});
		return allEntries.sort((a, b) => {
			const ra = rank.get(a.label.toLowerCase());
			const rb = rank.get(b.label.toLowerCase());
			if (ra !== void 0 && rb !== void 0) return ra - rb;
			if (ra !== void 0) return -1;
			if (rb !== void 0) return 1;
			return 0;
		});
	}, [products, settingsForm.homeCategoryOrder]);
	const loadUsersAndAdmins = async () => {
		setUsersLoading(true);
		try {
			const [uList, aList] = await Promise.all([fetchAllUsersAdmin(), fetchAllAdmins()]);
			setUsersList(uList);
			setAdminsList(aList);
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Could not load user accounts."));
		} finally {
			setUsersLoading(false);
		}
	};
	useEffect(() => {
		if (isAdmin && activeTab === "users") loadUsersAndAdmins();
	}, [isAdmin, activeTab]);
	const handleToggleAdminRole = async (user, currentlyAdmin) => {
		setErrorMsg(null);
		setFeedback(null);
		setRoleUpdatingUid(user.uid);
		try {
			if (currentlyAdmin) {
				await revokeAdminRole(user.uid);
				setFeedback(`Revoked admin role for ${user.fullName} (${user.email}).`);
			} else {
				await assignAdminRole(user.uid, user.email);
				setFeedback(`Assigned admin role to ${user.fullName} (${user.email}).`);
			}
			await loadUsersAndAdmins();
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Failed to update admin role."));
		} finally {
			setRoleUpdatingUid(null);
		}
	};
	const handleManualGrantAdmin = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setFeedback(null);
		if (!manualAdminUid.trim() || !manualAdminEmail.trim()) {
			setErrorMsg("Both User UID and Email are required.");
			return;
		}
		setRoleUpdatingUid(manualAdminUid.trim());
		try {
			await assignAdminRole(manualAdminUid.trim(), manualAdminEmail.trim());
			setFeedback(`Granted admin role to ${manualAdminEmail.trim()}.`);
			setManualAdminUid("");
			setManualAdminEmail("");
			await loadUsersAndAdmins();
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Failed to grant admin role."));
		} finally {
			setRoleUpdatingUid(null);
		}
	};
	const openCreateForm = () => {
		setEditingId(null);
		setSlugManuallyEdited(false);
		setForm({
			...EMPTY_FORM_STATE,
			images: [],
			buyLinks: [],
			productionSpecs: DEFAULT_PRODUCTION_SPECS.map((item) => ({ ...item }))
		});
		setNewImageUrl("");
		setErrorMsg(null);
		setActiveTab("catalog");
		setFormOpen(true);
	};
	const openEditForm = (book) => {
		setEditingId(book.id);
		setSlugManuallyEdited(Boolean(book.slug));
		setForm({
			title: book.title,
			slug: book.slug || extractAsciiBookSlug(book.title),
			description: book.description,
			regularPriceStr: String(book.regularPrice || 48),
			offerPriceStr: String(book.offerPrice || 38),
			category: book.category,
			images: [...book.images],
			isActive: book.isActive,
			author: book.author || "",
			language: book.language || "",
			isbn: book.isbn || "",
			format: book.format || "",
			pagesStr: book.pages ? String(book.pages) : "",
			publicationYearStr: book.publicationYear ? String(book.publicationYear) : "2026",
			publisher: book.publisher || "h1 Publishing",
			amazonUrl: book.amazonUrl || "",
			secondaryUrl: book.secondaryUrl || "",
			buyLinks: book.buyLinks ? book.buyLinks.map((item) => ({ ...item })) : [],
			showProductionSpecs: book.showProductionSpecs !== false,
			productionSpecs: book.productionSpecs !== void 0 ? book.productionSpecs.map((item) => ({ ...item })) : DEFAULT_PRODUCTION_SPECS.map((item) => ({ ...item })),
			heroEyebrow: book.heroEyebrow || "",
			heroTagline: book.heroTagline || "",
			heroSubtitle: book.heroSubtitle || "",
			heroScrim: book.heroScrim || "default",
			heroBackgroundImage: book.heroBackgroundImage || "",
			heroPageImage: book.heroPageImage || "",
			heroCoverImage: book.heroCoverImage || ""
		});
		setNewImageUrl("");
		setErrorMsg(null);
		setActiveTab("catalog");
		setFormOpen(true);
	};
	const handleUploadHeroLayerFile = async (slot, e) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		setErrorMsg(null);
		setUploadingHeroSlot(slot);
		try {
			const downloadUrl = await uploadBookCoverImage(file);
			setForm((prev) => ({
				...prev,
				...slot === "background" ? { heroBackgroundImage: downloadUrl } : {},
				...slot === "page" ? { heroPageImage: downloadUrl } : {},
				...slot === "cover" ? { heroCoverImage: downloadUrl } : {}
			}));
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, `Failed to upload hero ${slot} image.`));
		} finally {
			setUploadingHeroSlot(null);
		}
	};
	const addImageToForm = (url, asCover = false) => {
		const trimmed = url.trim();
		if (!trimmed) return;
		if (trimmed.length > 2e3) {
			setErrorMsg("Image URL must be 2,000 characters or fewer.");
			return;
		}
		if (form.images.length >= 10) {
			setErrorMsg("Maximum 10 images allowed per product.");
			return;
		}
		setForm((prev) => ({
			...prev,
			images: asCover ? [trimmed, ...prev.images] : [...prev.images, trimmed]
		}));
		setNewImageUrl("");
		setErrorMsg(null);
	};
	const handleUploadCoverFile = async (e) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		if (form.images.length >= 10) {
			setErrorMsg("Maximum 10 images allowed per product.");
			return;
		}
		setErrorMsg(null);
		setUploadingImage(true);
		try {
			const downloadUrl = await uploadBookCoverImage(file);
			addImageToForm(downloadUrl, form.images.length === 0);
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Failed to upload image file."));
		} finally {
			setUploadingImage(false);
		}
	};
	const setImageAsCover = (idx) => {
		setForm((prev) => {
			if (idx <= 0 || idx >= prev.images.length) return prev;
			const next = [...prev.images];
			const [chosen] = next.splice(idx, 1);
			next.unshift(chosen);
			return {
				...prev,
				images: next
			};
		});
	};
	const moveImageInForm = (idx, direction) => {
		setForm((prev) => {
			const target = idx + direction;
			if (target < 0 || target >= prev.images.length) return prev;
			const next = [...prev.images];
			const [moved] = next.splice(idx, 1);
			next.splice(target, 0, moved);
			return {
				...prev,
				images: next
			};
		});
	};
	const removeImageFromForm = (idx) => {
		setForm((prev) => ({
			...prev,
			images: prev.images.filter((_, i) => i !== idx)
		}));
	};
	const handleSaveProduct = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setFeedback(null);
		const resolvedCategory = form.category.trim();
		const regularPrice = Math.max(.01, Number(form.regularPriceStr) || 48);
		const offerPrice = Math.max(.01, Math.min(regularPrice, Number(form.offerPriceStr) || regularPrice));
		const parsedPages = form.pagesStr.trim() ? Math.round(Number(form.pagesStr)) : void 0;
		const parsedYear = form.publicationYearStr.trim() ? Math.round(Number(form.publicationYearStr)) : void 0;
		const cleanedSlug = sanitizeBookSlug(form.slug);
		if (!form.title.trim()) {
			setErrorMsg("Book title is required.");
			return;
		}
		if (form.title.trim().length > 160) {
			setErrorMsg("Book title must be 160 characters or fewer.");
			return;
		}
		if (form.heroSubtitle.trim().length > 150) {
			setErrorMsg("Short description must be 150 characters or fewer.");
			return;
		}
		if (form.slug.trim() && !cleanedSlug) {
			setErrorMsg("Book URL domain name must use English letters, numbers, or hyphens (e.g. malayalam-edition).");
			return;
		}
		if (!form.description.trim()) {
			setErrorMsg("Book description is required.");
			return;
		}
		if (!resolvedCategory) {
			setErrorMsg("Please enter or select a category.");
			return;
		}
		if (resolvedCategory.length > 80) {
			setErrorMsg("Category name must be 80 characters or fewer.");
			return;
		}
		const fallbackCatalogImages = [
			form.heroCoverImage.trim(),
			form.heroBackgroundImage.trim(),
			form.heroPageImage.trim()
		].filter(Boolean);
		const resolvedImages = form.images.length > 0 ? form.images : fallbackCatalogImages.slice(0, 1);
		if (resolvedImages.length === 0) {
			setErrorMsg("Please upload or attach at least one cover or hero image.");
			return;
		}
		if (parsedPages !== void 0 && (!Number.isInteger(parsedPages) || parsedPages < 1 || parsedPages > 1e4)) {
			setErrorMsg("Pages must be a whole number between 1 and 10,000.");
			return;
		}
		if (parsedYear !== void 0 && (!Number.isInteger(parsedYear) || parsedYear < 1800 || parsedYear > 2100)) {
			setErrorMsg("Publication year must be between 1800 and 2100.");
			return;
		}
		const cleanedProductionSpecs = form.productionSpecs.slice(0, 6).map((item) => ({
			title: item.title.trim().slice(0, 120),
			detail: item.detail.trim().slice(0, 400)
		})).filter((item) => item.title.length > 0 || item.detail.length > 0).map((item) => ({
			title: item.title || "Production Note",
			detail: item.detail
		}));
		const cleanedBuyLinks = form.buyLinks.slice(0, 6).map((item) => ({
			label: item.label.trim().slice(0, 80),
			url: item.url.trim().slice(0, 600)
		})).filter((item) => item.url.length > 0).map((item) => ({
			label: item.label || "Buy Edition",
			url: item.url
		}));
		const payload = {
			title: form.title.trim(),
			slug: cleanedSlug || void 0,
			description: form.description.trim(),
			regularPrice,
			offerPrice,
			category: resolvedCategory,
			images: resolvedImages,
			isActive: form.isActive,
			author: form.author.trim() || void 0,
			language: form.language.trim().slice(0, 40) || void 0,
			isbn: form.isbn.trim() || void 0,
			format: form.format.trim() || void 0,
			pages: parsedPages,
			publicationYear: parsedYear,
			publisher: form.publisher.trim() || "h1 Publishing",
			amazonUrl: form.amazonUrl.trim() || void 0,
			secondaryUrl: form.secondaryUrl.trim() || void 0,
			buyLinks: cleanedBuyLinks,
			showProductionSpecs: form.showProductionSpecs,
			productionSpecs: cleanedProductionSpecs,
			heroEyebrow: form.heroEyebrow.trim() || void 0,
			heroTagline: form.heroTagline.trim() || void 0,
			heroSubtitle: form.heroSubtitle.trim().slice(0, 150) || void 0,
			heroScrim: form.heroScrim,
			heroBackgroundImage: form.heroBackgroundImage.trim() || void 0,
			heroPageImage: form.heroPageImage.trim() || void 0,
			heroCoverImage: form.heroCoverImage.trim() || void 0
		};
		setSaving(true);
		try {
			if (editingId) {
				await updateProduct(editingId, payload);
				setFeedback(`Updated "${payload.title}".`);
			} else {
				await createProduct(payload);
				setFeedback(`Published "${payload.title}" under "${payload.category}".`);
			}
			setFormOpen(false);
			await onRefreshCatalog();
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Failed to save publication."));
		} finally {
			setSaving(false);
		}
	};
	const handleToggleActive = async (book) => {
		setErrorMsg(null);
		try {
			await updateProduct(book.id, {
				title: book.title,
				slug: book.slug,
				description: book.description,
				regularPrice: book.regularPrice,
				offerPrice: book.offerPrice,
				category: book.category,
				images: book.images,
				isActive: !book.isActive,
				author: book.author,
				language: book.language,
				isbn: book.isbn,
				format: book.format,
				pages: book.pages,
				publicationYear: book.publicationYear,
				publisher: book.publisher,
				amazonUrl: book.amazonUrl,
				secondaryUrl: book.secondaryUrl,
				buyLinks: book.buyLinks,
				showProductionSpecs: book.showProductionSpecs,
				productionSpecs: book.productionSpecs,
				heroEyebrow: book.heroEyebrow,
				heroTagline: book.heroTagline,
				heroSubtitle: book.heroSubtitle,
				heroScrim: book.heroScrim,
				heroBackgroundImage: book.heroBackgroundImage,
				heroPageImage: book.heroPageImage,
				heroCoverImage: book.heroCoverImage
			});
			await onRefreshCatalog();
			setFeedback(`"${book.title}" marked as ${!book.isActive ? "Active (Visible)" : "Draft (Hidden)"}.`);
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Could not update product status."));
		}
	};
	const handleDelete = async (id, title) => {
		setErrorMsg(null);
		try {
			await deleteProduct(id);
			setConfirmDeleteId(null);
			setFeedback(`Deleted "${title}" from catalog.`);
			await onRefreshCatalog();
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Could not delete product."));
		}
	};
	const handleSeed = async () => {
		setSeeding(true);
		setErrorMsg(null);
		try {
			await onSeedCatalog();
			setFeedback("Starter catalog published to Firestore.");
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Could not seed starter catalog."));
		} finally {
			setSeeding(false);
		}
	};
	const saveAllStorefront = async (overrides) => {
		setErrorMsg(null);
		setFeedback(null);
		setWriteDiagnostic(null);
		if (settingsForm.amazonEnabled && !settingsForm.amazonLabel.trim()) {
			setErrorMsg("Primary retailer button label is required when enabled.");
			return;
		}
		if (settingsForm.secondaryEnabled && !settingsForm.secondaryLabel.trim()) {
			setErrorMsg("Second retailer button label is required when enabled.");
			return;
		}
		const emailTrimmed = settingsForm.contactEmail.trim();
		if (emailTrimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
			setErrorMsg("Please enter a valid contact email address or leave the field blank.");
			return;
		}
		if (!settingsForm.termsTitle.trim()) {
			setErrorMsg("Terms & Conditions title is required.");
			return;
		}
		if (!settingsForm.termsContent.trim()) {
			setErrorMsg("Terms & Conditions content cannot be empty.");
			return;
		}
		const parsedTermsVersion = Number(settingsForm.termsVersion);
		if (!Number.isInteger(parsedTermsVersion) || parsedTermsVersion < 1 || parsedTermsVersion > 1e4) {
			setErrorMsg("Terms version must be a whole number between 1 and 10,000.");
			return;
		}
		setSavingAll(true);
		try {
			const saved = await saveStorefrontSettings({
				...settingsForm,
				carouselBookIds: overrides?.carouselBookIds ?? carouselDraftIds,
				homeCategoryOrder: overrides?.homeCategoryOrder ?? settingsForm.homeCategoryOrder
			});
			setCarouselDraftIds(saved.carouselBookIds);
			setSettingsForm((prev) => ({
				...prev,
				carouselBookIds: saved.carouselBookIds,
				homeCategoryOrder: saved.homeCategoryOrder
			}));
			onSettingsUpdated(saved);
			setFeedback(overrides?.successMessage ?? "Saved all homepage, footer, carousel, and storefront settings.");
		} catch (err) {
			if (err instanceof StorefrontSaveError) setWriteDiagnostic(err.diagnostic);
			setErrorMsg(formatErrorMessage(err, "Failed to save changes."));
		} finally {
			setSavingAll(false);
		}
	};
	const hasUnsavedCategoryOrder = useMemo(() => {
		return JSON.stringify(storefrontSettings.homeCategoryOrder || []) !== JSON.stringify(settingsForm.homeCategoryOrder || []);
	}, [storefrontSettings.homeCategoryOrder, settingsForm.homeCategoryOrder]);
	const saveCategoryOrderOnly = async (nextOrder, successMessage = "Homepage category order saved.") => {
		setErrorMsg(null);
		setFeedback(null);
		setWriteDiagnostic(null);
		const targetOrder = nextOrder ?? settingsForm.homeCategoryOrder;
		setSavingOrder(true);
		try {
			const saved = await saveHomeCategoryOrder(targetOrder, storefrontSettings);
			skipNextDraftSyncRef.current = true;
			setSettingsForm((prev) => ({
				...prev,
				homeCategoryOrder: saved.homeCategoryOrder
			}));
			onSettingsUpdated({
				...storefrontSettings,
				homeCategoryOrder: saved.homeCategoryOrder,
				updatedAt: saved.updatedAt
			});
			setFeedback(successMessage);
		} catch (err) {
			if (err instanceof StorefrontSaveError) setWriteDiagnostic(err.diagnostic);
			setErrorMsg(formatErrorMessage(err, "Failed to save homepage category order."));
		} finally {
			setSavingOrder(false);
		}
	};
	const handleRunWriteDiagnostics = async () => {
		setDiagnosing(true);
		try {
			const diag = await diagnoseStorefrontWriteAccess({
				...settingsForm,
				carouselBookIds: carouselDraftIds
			});
			setWriteDiagnostic(diag);
		} catch {} finally {
			setDiagnosing(false);
		}
	};
	const handleSaveSettings = async (e) => {
		e.preventDefault();
		await saveAllStorefront();
	};
	const updateFooterColumn = (index, field, value) => {
		setSettingsForm((prev) => ({
			...prev,
			footerColumns: prev.footerColumns.map((col, i) => i === index ? {
				...col,
				[field]: value
			} : col)
		}));
	};
	const addFooterColumn = () => {
		setSettingsForm((prev) => {
			if (prev.footerColumns.length >= 4) return prev;
			return {
				...prev,
				footerColumns: [...prev.footerColumns, {
					heading: "New Column",
					body: "Add details, addresses, or editorial notes here."
				}]
			};
		});
	};
	const removeFooterColumn = (index) => {
		setSettingsForm((prev) => ({
			...prev,
			footerColumns: prev.footerColumns.filter((_, i) => i !== index)
		}));
	};
	const moveFooterColumn = (index, direction) => {
		setSettingsForm((prev) => {
			const target = index + direction;
			if (target < 0 || target >= prev.footerColumns.length) return prev;
			const next = [...prev.footerColumns];
			const [moved] = next.splice(index, 1);
			next.splice(target, 0, moved);
			return {
				...prev,
				footerColumns: next
			};
		});
	};
	const updateFooterNavLink = (index, field, value) => {
		setSettingsForm((prev) => ({
			...prev,
			footerNavLinks: prev.footerNavLinks.map((link, i) => i === index ? {
				...link,
				[field]: value
			} : link)
		}));
	};
	const addFooterNavLink = () => {
		setSettingsForm((prev) => {
			if (prev.footerNavLinks.length >= 10) return prev;
			return {
				...prev,
				footerNavLinks: [...prev.footerNavLinks, {
					label: "New Link",
					target: "books"
				}]
			};
		});
	};
	const removeFooterNavLink = (index) => {
		setSettingsForm((prev) => ({
			...prev,
			footerNavLinks: prev.footerNavLinks.filter((_, i) => i !== index)
		}));
	};
	const moveFooterNavLink = (index, direction) => {
		setSettingsForm((prev) => {
			const target = index + direction;
			if (target < 0 || target >= prev.footerNavLinks.length) return prev;
			const next = [...prev.footerNavLinks];
			const [moved] = next.splice(index, 1);
			next.splice(target, 0, moved);
			return {
				...prev,
				footerNavLinks: next
			};
		});
	};
	const toggleCarouselBook = (bookId) => {
		setCarouselDraftIds((prev) => {
			if (prev.includes(bookId)) return prev.filter((id) => id !== bookId);
			if (prev.length >= 10) {
				setErrorMsg("You can select up to 10 books for the home carousel.");
				return prev;
			}
			setErrorMsg(null);
			return [...prev, bookId];
		});
	};
	const moveCarouselBook = (index, direction) => {
		setCarouselDraftIds((prev) => {
			const target = index + direction;
			if (target < 0 || target >= prev.length) return prev;
			const next = [...prev];
			const [item] = next.splice(index, 1);
			next.splice(target, 0, item);
			return next;
		});
	};
	const moveHomeCategory = (index, direction) => {
		const target = index + direction;
		if (target < 0 || target >= orderedHomeCategories.length) return;
		const nextOrder = orderedHomeCategories.map((c) => c.label.trim());
		const [moved] = nextOrder.splice(index, 1);
		nextOrder.splice(target, 0, moved);
		setSettingsForm((prev) => ({
			...prev,
			homeCategoryOrder: nextOrder
		}));
	};
	const openCreateNewsForm = () => {
		setNewsEditingId(null);
		setNewsForm({
			...EMPTY_NEWS_FORM,
			publishedDate: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
		});
		setErrorMsg(null);
		setActiveTab("news");
		setNewsFormOpen(true);
	};
	const openEditNewsForm = (post) => {
		setNewsEditingId(post.id);
		setNewsForm({
			title: post.title,
			publishedDate: post.publishedDate,
			summary: post.summary || "",
			coverImage: post.coverImage || "",
			markdownContent: post.markdownContent,
			isPublished: post.isPublished
		});
		setErrorMsg(null);
		setActiveTab("news");
		setNewsFormOpen(true);
	};
	const handleUploadNewsCoverFile = async (e) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		setErrorMsg(null);
		setUploadingNewsImage(true);
		try {
			const downloadUrl = await uploadBookCoverImage(file);
			setNewsForm((prev) => ({
				...prev,
				coverImage: downloadUrl
			}));
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Failed to upload news cover image."));
		} finally {
			setUploadingNewsImage(false);
		}
	};
	const insertMarkdownSnippet = (before, after = "", placeholder = "") => {
		const el = markdownTextareaRef.current;
		if (!el) {
			setNewsForm((prev) => ({
				...prev,
				markdownContent: `${prev.markdownContent}\n${before}${placeholder}${after}`
			}));
			return;
		}
		const start = el.selectionStart ?? el.value.length;
		const end = el.selectionEnd ?? el.value.length;
		const selected = el.value.slice(start, end) || placeholder;
		const updated = el.value.slice(0, start) + before + selected + after + el.value.slice(end);
		setNewsForm((prev) => ({
			...prev,
			markdownContent: updated
		}));
		window.requestAnimationFrame(() => {
			el.focus();
			const cursor = start + before.length + selected.length;
			el.setSelectionRange(cursor, cursor);
		});
	};
	const insertTermsMarkdownSnippet = (before, after = "", placeholder = "") => {
		const el = termsTextareaRef.current;
		if (!el) {
			setSettingsForm((prev) => ({
				...prev,
				termsContent: `${prev.termsContent}\n${before}${placeholder}${after}`
			}));
			return;
		}
		const start = el.selectionStart ?? el.value.length;
		const end = el.selectionEnd ?? el.value.length;
		const selected = el.value.slice(start, end) || placeholder;
		const updated = el.value.slice(0, start) + before + selected + after + el.value.slice(end);
		setSettingsForm((prev) => ({
			...prev,
			termsContent: updated
		}));
		window.requestAnimationFrame(() => {
			el.focus();
			const cursor = start + before.length + selected.length;
			el.setSelectionRange(cursor, cursor);
		});
	};
	const handleSaveNews = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setFeedback(null);
		if (!newsForm.title.trim()) {
			setErrorMsg("Release headline is required.");
			return;
		}
		if (!newsForm.markdownContent.trim()) {
			setErrorMsg("Markdown content is required.");
			return;
		}
		const payload = {
			title: newsForm.title.trim(),
			publishedDate: newsForm.publishedDate.trim() || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
			summary: newsForm.summary.trim() || void 0,
			coverImage: newsForm.coverImage.trim() || void 0,
			markdownContent: newsForm.markdownContent.trim(),
			isPublished: newsForm.isPublished
		};
		setSavingNews(true);
		try {
			if (newsEditingId) {
				await updateNewsPost(newsEditingId, payload);
				setFeedback(`Updated release post "${payload.title}".`);
			} else {
				await createNewsPost(payload);
				setFeedback(`Published release post "${payload.title}".`);
			}
			setNewsFormOpen(false);
			await onRefreshNews();
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Failed to save news post."));
		} finally {
			setSavingNews(false);
		}
	};
	const handleToggleNewsPublished = async (post) => {
		setErrorMsg(null);
		try {
			await updateNewsPost(post.id, {
				title: post.title,
				publishedDate: post.publishedDate,
				summary: post.summary,
				coverImage: post.coverImage,
				markdownContent: post.markdownContent,
				isPublished: !post.isPublished
			});
			await onRefreshNews();
			setFeedback(`"${post.title}" marked as ${!post.isPublished ? "Published" : "Draft"}.`);
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Could not update news post status."));
		}
	};
	const handleDeleteNews = async (id, title) => {
		setErrorMsg(null);
		try {
			await deleteNewsPost(id);
			setConfirmDeleteNewsId(null);
			setFeedback(`Deleted news post "${title}".`);
			await onRefreshNews();
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Could not delete news post."));
		}
	};
	const handleSeedNews = async () => {
		setSeedingNews(true);
		setErrorMsg(null);
		try {
			await onSeedNews();
			setFeedback("Starter news dispatches published to Firestore.");
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Could not seed starter news."));
		} finally {
			setSeedingNews(false);
		}
	};
	if (authLoading) return /* @__PURE__ */ jsx("main", {
		className: "max-w-[1280px] mx-auto px-4 sm:px-8 py-16",
		children: /* @__PURE__ */ jsx("div", {
			className: "max-w-md mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 text-center",
			children: /* @__PURE__ */ jsx("p", {
				className: "text-sm text-[#6B665D]",
				children: "Verifying administrator session..."
			})
		})
	});
	const handleAdminSignIn = async () => {
		if (signingIn) return;
		setErrorMsg(null);
		setSigningIn(true);
		try {
			await onSignInGoogle();
		} catch (err) {
			setErrorMsg(formatErrorMessage(err, "Google Sign-In could not be completed."));
		} finally {
			setSigningIn(false);
		}
	};
	if (!currentUser) return /* @__PURE__ */ jsx("main", {
		className: "max-w-[1280px] mx-auto px-4 sm:px-8 py-16",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-w-md mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-5 text-center",
			children: [
				/* @__PURE__ */ jsx("h1", {
					className: "font-serif text-2xl font-semibold text-[#161615]",
					children: "h1 Publishing Admin Desk"
				}),
				/* @__PURE__ */ jsx("p", {
					className: "text-sm text-[#5A5751] leading-relaxed",
					children: "Sign in with your authorized Google account to add, edit, archive, or remove editions from the catalog."
				}),
				errorMsg && /* @__PURE__ */ jsx("div", {
					role: "alert",
					className: "p-3 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-xs text-[#9F3120] text-left",
					children: errorMsg
				}),
				/* @__PURE__ */ jsx("button", {
					type: "button",
					disabled: signingIn,
					onClick: () => void handleAdminSignIn(),
					className: "w-full py-2.5 px-4 text-sm font-medium bg-[#161615] hover:bg-[#2A2A28] disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer",
					children: signingIn ? "Opening Google Sign-In..." : "Sign in with Google"
				})
			]
		})
	});
	if (!isAdmin) return /* @__PURE__ */ jsx("main", {
		className: "max-w-[1280px] mx-auto px-4 sm:px-8 py-16",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-w-lg mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-4",
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: "flex items-center gap-2.5 text-[#B83B28]",
					children: [/* @__PURE__ */ jsx(ShieldAlert, { className: "w-5 h-5" }), /* @__PURE__ */ jsx("h1", {
						className: "font-serif text-xl font-semibold text-[#161615]",
						children: "Administrator Access Required"
					})]
				}),
				/* @__PURE__ */ jsxs("p", {
					className: "text-sm text-[#5A5751] leading-relaxed",
					children: [
						"Signed in as ",
						/* @__PURE__ */ jsx("span", {
							className: "font-mono text-[#161615]",
							children: currentUser.email
						}),
						". This account does not hold catalog management permissions."
					]
				}),
				/* @__PURE__ */ jsxs("button", {
					type: "button",
					onClick: () => void onSignOut(),
					className: "inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] transition-colors cursor-pointer",
					children: [/* @__PURE__ */ jsx(LogOut, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: "Sign Out" })]
				})
			]
		})
	});
	return /* @__PURE__ */ jsxs("main", {
		className: "max-w-[1280px] mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-8",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E1D8] pb-6",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ jsxs("p", {
						className: "text-xs text-[#6B665D]",
						children: ["Signed in as ", /* @__PURE__ */ jsx("span", {
							className: "font-mono text-[#161615]",
							children: currentUser.email
						})]
					}), /* @__PURE__ */ jsx("h1", {
						className: "font-serif text-3xl font-semibold text-[#161615]",
						children: "Catalog & Press Administration"
					})]
				}), /* @__PURE__ */ jsxs("div", {
					className: "flex flex-wrap items-center gap-3",
					children: [
						!hasCloudProducts && /* @__PURE__ */ jsxs("button", {
							type: "button",
							disabled: seeding,
							onClick: handleSeed,
							className: "inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#F3F1EC] border border-[#D8D3C8] text-[#161615] rounded-lg hover:bg-[#E7E3D8] transition-colors whitespace-nowrap cursor-pointer",
							children: [/* @__PURE__ */ jsx(Database, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: seeding ? "Publishing..." : "Seed Starter Catalog" })]
						}),
						/* @__PURE__ */ jsxs("button", {
							type: "button",
							disabled: savingAll,
							onClick: () => void saveAllStorefront(),
							className: `inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${hasUnsavedStorefrontChanges ? "bg-[#161615] hover:bg-[#B83B28] text-white" : "bg-[#F3F1EC] border border-[#D8D3C8] hover:bg-[#E7E3D8] text-[#161615]"}`,
							children: [/* @__PURE__ */ jsx(Check, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: savingAll ? "Saving All..." : hasUnsavedStorefrontChanges ? "Save All Changes" : "Saved" })]
						}),
						/* @__PURE__ */ jsxs("button", {
							type: "button",
							onClick: openCreateForm,
							className: "inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#B83B28] hover:bg-[#9F3120] text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer",
							children: [/* @__PURE__ */ jsx(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: "Add Product" })]
						}),
						/* @__PURE__ */ jsxs("button", {
							type: "button",
							onClick: () => void onSignOut(),
							className: "inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium border border-[#D8D3C8] bg-white text-[#161615] rounded-lg hover:bg-[#F3F1EC] transition-colors whitespace-nowrap cursor-pointer",
							children: [/* @__PURE__ */ jsx(LogOut, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: "Sign Out" })]
						})
					]
				})]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "flex flex-wrap items-center gap-1 p-1 bg-[#EFECE5] rounded-lg w-fit max-w-full overflow-x-auto no-scrollbar",
				children: [
					/* @__PURE__ */ jsxs("button", {
						type: "button",
						onClick: () => setActiveTab("catalog"),
						className: `px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${activeTab === "catalog" ? "bg-white text-[#161615] shadow-xs" : "text-[#5A5751] hover:text-[#161615]"}`,
						children: [
							"Products (",
							products.length,
							")"
						]
					}),
					/* @__PURE__ */ jsxs("button", {
						type: "button",
						onClick: () => setActiveTab("carousel"),
						className: `inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${activeTab === "carousel" ? "bg-white text-[#161615] shadow-xs" : "text-[#5A5751] hover:text-[#161615]"}`,
						children: [/* @__PURE__ */ jsx(LayoutGrid, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Home Page" })]
					}),
					/* @__PURE__ */ jsxs("button", {
						type: "button",
						onClick: () => setActiveTab("footer"),
						className: `inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${activeTab === "footer" ? "bg-white text-[#161615] shadow-xs" : "text-[#5A5751] hover:text-[#161615]"}`,
						children: [/* @__PURE__ */ jsx(Globe, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Footer" })]
					}),
					/* @__PURE__ */ jsxs("button", {
						type: "button",
						onClick: () => setActiveTab("news"),
						className: `inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${activeTab === "news" ? "bg-white text-[#161615] shadow-xs" : "text-[#5A5751] hover:text-[#161615]"}`,
						children: [/* @__PURE__ */ jsx(Newspaper, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsxs("span", { children: [
							"News (",
							newsPosts.length,
							")"
						] })]
					}),
					/* @__PURE__ */ jsxs("button", {
						type: "button",
						onClick: () => setActiveTab("terms"),
						className: `inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${activeTab === "terms" ? "bg-white text-[#161615] shadow-xs" : "text-[#5A5751] hover:text-[#161615]"}`,
						children: [/* @__PURE__ */ jsx(FileText, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Terms" })]
					}),
					/* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: () => setActiveTab("users"),
						className: `px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${activeTab === "users" ? "bg-white text-[#161615] shadow-xs" : "text-[#5A5751] hover:text-[#161615]"}`,
						children: "Users & Roles"
					}),
					/* @__PURE__ */ jsxs("button", {
						type: "button",
						onClick: () => setActiveTab("settings"),
						className: `inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${activeTab === "settings" ? "bg-white text-[#161615] shadow-xs" : "text-[#5A5751] hover:text-[#161615]"}`,
						children: [/* @__PURE__ */ jsx(Settings, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Settings" })]
					})
				]
			}),
			feedback && /* @__PURE__ */ jsxs("div", {
				className: "p-3.5 rounded-lg bg-[#EDF6F0] border border-[#C2E0CE] text-sm text-[#1E6B47] flex items-center justify-between gap-3",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ jsx(Check, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ jsx("span", { children: feedback })]
				}), /* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: () => setFeedback(null),
					className: "text-xs underline cursor-pointer",
					children: "Dismiss"
				})]
			}),
			errorMsg && /* @__PURE__ */ jsxs("div", {
				role: "alert",
				className: "p-4 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-sm text-[#9F3120] space-y-2.5",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "flex flex-col sm:flex-row sm:items-start justify-between gap-2",
					children: [/* @__PURE__ */ jsx("p", {
						className: "font-medium leading-snug",
						children: errorMsg
					}), /* @__PURE__ */ jsxs("div", {
						className: "flex items-center gap-3 shrink-0",
						children: [errorMsg.toLowerCase().includes("permission") && /* @__PURE__ */ jsx("button", {
							type: "button",
							disabled: diagnosing,
							onClick: () => void handleRunWriteDiagnostics(),
							className: "text-xs font-medium underline hover:text-[#7D2417] cursor-pointer disabled:opacity-60 whitespace-nowrap",
							children: diagnosing ? "Checking..." : "Check Permissions"
						}), /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => {
								setErrorMsg(null);
								setWriteDiagnostic(null);
							},
							className: "text-xs underline hover:text-[#7D2417] cursor-pointer whitespace-nowrap",
							children: "Dismiss"
						})]
					})]
				}), writeDiagnostic && /* @__PURE__ */ jsxs("div", {
					className: "rounded-md bg-white/80 border border-[#EBC5BE] px-3 py-2 text-[11px] text-[#5A5751] space-y-1",
					children: [
						/* @__PURE__ */ jsxs("p", {
							className: "font-semibold text-[#7D2417]",
							children: [
								"Write Diagnostic (",
								writeDiagnostic.source,
								" · ",
								writeDiagnostic.operation,
								" on",
								" ",
								/* @__PURE__ */ jsx("span", {
									className: "font-mono",
									children: writeDiagnostic.path
								}),
								")"
							]
						}),
						/* @__PURE__ */ jsx("p", { children: writeDiagnostic.message }),
						writeDiagnostic.failingField && /* @__PURE__ */ jsxs("p", { children: [
							"Failing field:",
							" ",
							/* @__PURE__ */ jsx("span", {
								className: "font-mono font-semibold text-[#161615]",
								children: writeDiagnostic.failingField
							})
						] }),
						/* @__PURE__ */ jsxs("p", {
							className: "font-mono text-[10px] text-[#6B665D] break-all",
							children: [
								"email=",
								writeDiagnostic.authEmail ?? "none",
								" · verified=",
								String(writeDiagnostic.emailVerified ?? false),
								" · token_verified=",
								String(writeDiagnostic.claimEmailVerified ?? "unknown"),
								" · provider=",
								writeDiagnostic.providerId ?? "unknown",
								" · token_refreshed=",
								String(writeDiagnostic.tokenRefreshed ?? false),
								" · admin_list=",
								String(writeDiagnostic.isBootstrappedAdmin ?? false),
								writeDiagnostic.docExists !== null && writeDiagnostic.docExists !== void 0 ? ` · doc_exists=${String(writeDiagnostic.docExists)}` : ""
							]
						})
					]
				})]
			}),
			formOpen && activeTab === "catalog" && /* @__PURE__ */ jsxs("form", {
				onSubmit: handleSaveProduct,
				className: "bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-8",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "flex items-center justify-between border-b border-[#ECE8DF] pb-4",
						children: [/* @__PURE__ */ jsx("h2", {
							className: "font-serif text-2xl font-semibold text-[#161615]",
							children: editingId ? "Edit Book" : "Add New Book"
						}), /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => setFormOpen(false),
							"aria-label": "Cancel editing",
							className: "w-9 h-9 rounded-lg border border-[#E5E1D8] flex items-center justify-center text-[#5A5751] hover:text-[#161615] cursor-pointer",
							children: /* @__PURE__ */ jsx(X, { className: "w-4 h-4" })
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "space-y-5",
						children: [
							/* @__PURE__ */ jsxs("div", {
								className: "space-y-0.5",
								children: [/* @__PURE__ */ jsx("h3", {
									className: "font-serif text-xl font-semibold text-[#161615]",
									children: "Hero Banner"
								}), /* @__PURE__ */ jsx("p", {
									className: "text-xs text-[#6B665D]",
									children: "Controls the full-screen opening banner of this book's page, ordered from top to bottom as readers see it."
								})]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "grid grid-cols-1 md:grid-cols-2 gap-4",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "space-y-1.5",
									children: [
										/* @__PURE__ */ jsxs("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ jsx("label", {
												htmlFor: "prod-title",
												className: "block text-xs font-medium text-[#45423D]",
												children: "Book Title (English or any language, e.g. Malayalam) *"
											}), /* @__PURE__ */ jsxs("span", {
												className: `text-[11px] font-mono tabular-nums ${form.title.trim().length > 50 ? "text-amber-700 font-semibold" : "text-[#736E65]"}`,
												children: [
													form.title.trim().length,
													" / ",
													50,
													" SEO"
												]
											})]
										}),
										/* @__PURE__ */ jsx("input", {
											id: "prod-title",
											type: "text",
											required: true,
											maxLength: 160,
											value: form.title,
											onChange: (e) => {
												const nextTitle = e.target.value;
												setForm((prev) => ({
													...prev,
													title: nextTitle,
													slug: !editingId && !slugManuallyEdited ? extractAsciiBookSlug(nextTitle) : prev.slug
												}));
											},
											placeholder: "e.g. Architecture of Light or ആരാച്ചാർ",
											className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
										}),
										form.title.trim().length > 50 && /* @__PURE__ */ jsxs("p", {
											className: "text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 leading-snug",
											children: [
												"Longer titles are allowed on the page, but search engines and SEO title tags cut off past ",
												50,
												" characters. Trimmed SEO preview:",
												" ",
												/* @__PURE__ */ jsxs("span", {
													className: "font-medium",
													children: [
														"“",
														trimSeoTitle(form.title, 50),
														"”"
													]
												})
											]
										})
									]
								}), /* @__PURE__ */ jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "prod-author",
										className: "block text-xs font-medium text-[#45423D]",
										children: "Author"
									}), /* @__PURE__ */ jsx("input", {
										id: "prod-author",
										type: "text",
										value: form.author,
										onChange: (e) => setForm({
											...form,
											author: e.target.value
										}),
										placeholder: "e.g. Marcus Weber",
										className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
									})]
								})]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "grid grid-cols-1 md:grid-cols-2 gap-4",
								children: [
									/* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5",
										children: [/* @__PURE__ */ jsxs("label", {
											htmlFor: "prod-hero-eyebrow",
											className: "block text-xs font-medium text-[#45423D]",
											children: [
												"Top Label",
												" ",
												/* @__PURE__ */ jsx("span", {
													className: "font-normal text-[#736E65]",
													children: "(Optional line above the book title)"
												})
											]
										}), /* @__PURE__ */ jsx("input", {
											id: "prod-hero-eyebrow",
											type: "text",
											maxLength: 160,
											value: form.heroEyebrow,
											onChange: (e) => setForm({
												...form,
												heroEyebrow: e.target.value
											}),
											placeholder: "e.g. Autumn Series · First Printing",
											className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
										})]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5",
										children: [/* @__PURE__ */ jsxs("label", {
											htmlFor: "prod-hero-scrim",
											className: "block text-xs font-medium text-[#45423D]",
											children: [
												"Background Darkness",
												" ",
												/* @__PURE__ */ jsx("span", {
													className: "font-normal text-[#736E65]",
													children: "(Improves text readability over artwork)"
												})
											]
										}), /* @__PURE__ */ jsxs("select", {
											id: "prod-hero-scrim",
											value: form.heroScrim,
											onChange: (e) => setForm({
												...form,
												heroScrim: e.target.value
											}),
											className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]",
											children: [
												/* @__PURE__ */ jsx("option", {
													value: "default",
													children: "Use Site Default"
												}),
												/* @__PURE__ */ jsx("option", {
													value: "light",
													children: "Light Overlay (Brighter Artwork)"
												}),
												/* @__PURE__ */ jsx("option", {
													value: "balanced",
													children: "Balanced Contrast"
												}),
												/* @__PURE__ */ jsx("option", {
													value: "deep",
													children: "Deep Contrast (Darkest Overlay)"
												})
											]
										})]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "md:col-span-2 space-y-1.5",
										children: [/* @__PURE__ */ jsxs("label", {
											htmlFor: "prod-hero-tagline",
											className: "block text-xs font-medium text-[#45423D]",
											children: [
												"Hero Tagline",
												" ",
												/* @__PURE__ */ jsx("span", {
													className: "font-normal text-[#736E65]",
													children: "(Shown right after Author and before Short Description)"
												})
											]
										}), /* @__PURE__ */ jsx("input", {
											id: "prod-hero-tagline",
											type: "text",
											maxLength: 240,
											value: form.heroTagline,
											onChange: (e) => setForm({
												...form,
												heroTagline: e.target.value
											}),
											placeholder: "e.g. A luminous meditation on memory, migration, and civic light.",
											className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
										})]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "md:col-span-2 space-y-1.5",
										children: [/* @__PURE__ */ jsxs("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ jsxs("label", {
												htmlFor: "prod-hero-subtitle",
												className: "block text-xs font-medium text-[#45423D]",
												children: [
													"Short Description",
													" ",
													/* @__PURE__ */ jsx("span", {
														className: "font-normal text-[#736E65]",
														children: "(Max 150 chars, supports **bold** & *italic*)"
													})
												]
											}), /* @__PURE__ */ jsxs("span", {
												className: `text-[11px] font-mono tabular-nums ${form.heroSubtitle.length >= 140 ? "text-amber-700 font-semibold" : "text-[#736E65]"}`,
												children: [form.heroSubtitle.length, " / 150"]
											})]
										}), /* @__PURE__ */ jsx("textarea", {
											id: "prod-hero-subtitle",
											rows: 2,
											maxLength: 150,
											value: form.heroSubtitle,
											onChange: (e) => setForm({
												...form,
												heroSubtitle: e.target.value.slice(0, 150)
											}),
											placeholder: "Concise hook shown on the Hero Banner (up to 150 characters); write the full book overview in Long Description below...",
											className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
										})]
									})
								]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "space-y-3 pt-1",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "space-y-0.5",
									children: [/* @__PURE__ */ jsx("p", {
										className: "text-xs font-semibold text-[#161615]",
										children: "Hero Banner Images (Upload Separately)"
									}), /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#6B665D]",
										children: "Suggested pixel dimensions give the sharpest proportions across desktop and mobile screens—any image size is accepted."
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: "grid grid-cols-1 md:grid-cols-3 gap-4",
									children: [
										/* @__PURE__ */ jsxs("div", {
											className: "p-3.5 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] space-y-2.5",
											children: [
												/* @__PURE__ */ jsxs("div", {
													className: "flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ jsx("span", {
														className: "text-xs font-semibold text-[#161615]",
														children: "1. Hero Background"
													}), form.heroBackgroundImage && /* @__PURE__ */ jsx("button", {
														type: "button",
														onClick: () => setForm({
															...form,
															heroBackgroundImage: ""
														}),
														className: "text-[11px] font-medium text-[#736E65] hover:text-[#B83B28] cursor-pointer",
														children: "Clear"
													})]
												}),
												/* @__PURE__ */ jsx("div", {
													className: "aspect-[16/9] rounded-lg overflow-hidden border border-[#E5E1D8] bg-[#EFECE5] flex items-center justify-center",
													children: form.heroBackgroundImage ? /* @__PURE__ */ jsx(BookImage, {
														src: form.heroBackgroundImage,
														alt: "Hero background preview",
														className: "w-full h-full object-cover"
													}) : /* @__PURE__ */ jsx("span", {
														className: "text-[11px] text-[#736E65] px-3 text-center",
														children: "Full-bleed scene / tabletop backdrop"
													})
												}),
												/* @__PURE__ */ jsx("input", {
													ref: heroBgInputRef,
													type: "file",
													accept: "image/jpeg,image/png,image/webp,image/avif,image/gif",
													onChange: (e) => void handleUploadHeroLayerFile("background", e),
													className: "sr-only",
													"aria-label": "Upload hero background image"
												}),
												/* @__PURE__ */ jsxs("div", {
													className: "flex gap-1.5",
													children: [/* @__PURE__ */ jsxs("button", {
														type: "button",
														disabled: uploadingHeroSlot === "background",
														onClick: () => heroBgInputRef.current?.click(),
														className: "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg cursor-pointer shrink-0",
														children: [/* @__PURE__ */ jsx(Upload, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: uploadingHeroSlot === "background" ? "Uploading..." : "Upload" })]
													}), /* @__PURE__ */ jsx("input", {
														type: "url",
														maxLength: 2e3,
														value: form.heroBackgroundImage,
														onChange: (e) => setForm({
															...form,
															heroBackgroundImage: e.target.value
														}),
														placeholder: "Or paste URL...",
														className: "min-w-0 flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
													})]
												}),
												/* @__PURE__ */ jsx("p", {
													className: "text-[11px] font-mono tabular-nums text-[#6B665D]",
													children: "Best size: 1920 × 1080 px (16:9 landscape)"
												})
											]
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "p-3.5 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] space-y-2.5",
											children: [
												/* @__PURE__ */ jsxs("div", {
													className: "flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ jsx("span", {
														className: "text-xs font-semibold text-[#161615]",
														children: "2. Book Page (Transparent PNG)"
													}), form.heroPageImage && /* @__PURE__ */ jsx("button", {
														type: "button",
														onClick: () => setForm({
															...form,
															heroPageImage: ""
														}),
														className: "text-[11px] font-medium text-[#736E65] hover:text-[#B83B28] cursor-pointer",
														children: "Clear"
													})]
												}),
												/* @__PURE__ */ jsx("div", {
													className: "aspect-[16/9] rounded-lg overflow-hidden border border-[#E5E1D8] bg-[radial-gradient(#dcd7cc_1px,transparent_1px)] [background-size:10px_10px] bg-white flex items-center justify-center p-2",
													children: form.heroPageImage ? /* @__PURE__ */ jsx("img", {
														src: form.heroPageImage,
														alt: "Transparent open book page preview",
														referrerPolicy: "no-referrer",
														className: "w-full h-full object-contain"
													}) : /* @__PURE__ */ jsx("span", {
														className: "text-[11px] text-[#736E65] px-3 text-center",
														children: "Open book spread PNG (center-right)"
													})
												}),
												/* @__PURE__ */ jsx("input", {
													ref: heroPageInputRef,
													type: "file",
													accept: "image/jpeg,image/png,image/webp,image/avif,image/gif",
													onChange: (e) => void handleUploadHeroLayerFile("page", e),
													className: "sr-only",
													"aria-label": "Upload transparent book page image"
												}),
												/* @__PURE__ */ jsxs("div", {
													className: "flex gap-1.5",
													children: [/* @__PURE__ */ jsxs("button", {
														type: "button",
														disabled: uploadingHeroSlot === "page",
														onClick: () => heroPageInputRef.current?.click(),
														className: "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg cursor-pointer shrink-0",
														children: [/* @__PURE__ */ jsx(Upload, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: uploadingHeroSlot === "page" ? "Uploading..." : "Upload" })]
													}), /* @__PURE__ */ jsx("input", {
														type: "url",
														maxLength: 2e3,
														value: form.heroPageImage,
														onChange: (e) => setForm({
															...form,
															heroPageImage: e.target.value
														}),
														placeholder: "Or paste PNG URL...",
														className: "min-w-0 flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
													})]
												}),
												/* @__PURE__ */ jsx("p", {
													className: "text-[11px] font-mono tabular-nums text-[#6B665D]",
													children: "Best size: 1400 × 1000 px (7:5 landscape PNG)"
												})
											]
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "p-3.5 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] space-y-2.5",
											children: [
												/* @__PURE__ */ jsxs("div", {
													className: "flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ jsx("span", {
														className: "text-xs font-semibold text-[#161615]",
														children: "3. Book Cover (Transparent PNG)"
													}), form.heroCoverImage && /* @__PURE__ */ jsx("button", {
														type: "button",
														onClick: () => setForm({
															...form,
															heroCoverImage: ""
														}),
														className: "text-[11px] font-medium text-[#736E65] hover:text-[#B83B28] cursor-pointer",
														children: "Clear"
													})]
												}),
												/* @__PURE__ */ jsx("div", {
													className: "aspect-[16/9] rounded-lg overflow-hidden border border-[#E5E1D8] bg-[radial-gradient(#dcd7cc_1px,transparent_1px)] [background-size:10px_10px] bg-white flex items-center justify-center p-2",
													children: form.heroCoverImage ? /* @__PURE__ */ jsx("img", {
														src: form.heroCoverImage,
														alt: "Transparent standing book cover preview",
														referrerPolicy: "no-referrer",
														className: "w-full h-full object-contain"
													}) : /* @__PURE__ */ jsx("span", {
														className: "text-[11px] text-[#736E65] px-3 text-center",
														children: "Standing book cover PNG (right side)"
													})
												}),
												/* @__PURE__ */ jsx("input", {
													ref: heroCoverInputRef,
													type: "file",
													accept: "image/jpeg,image/png,image/webp,image/avif,image/gif",
													onChange: (e) => void handleUploadHeroLayerFile("cover", e),
													className: "sr-only",
													"aria-label": "Upload transparent hero book cover image"
												}),
												/* @__PURE__ */ jsxs("div", {
													className: "flex gap-1.5",
													children: [/* @__PURE__ */ jsxs("button", {
														type: "button",
														disabled: uploadingHeroSlot === "cover",
														onClick: () => heroCoverInputRef.current?.click(),
														className: "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg cursor-pointer shrink-0",
														children: [/* @__PURE__ */ jsx(Upload, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: uploadingHeroSlot === "cover" ? "Uploading..." : "Upload" })]
													}), /* @__PURE__ */ jsx("input", {
														type: "url",
														maxLength: 2e3,
														value: form.heroCoverImage,
														onChange: (e) => setForm({
															...form,
															heroCoverImage: e.target.value
														}),
														placeholder: "Or paste PNG URL...",
														className: "min-w-0 flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
													})]
												}),
												/* @__PURE__ */ jsx("p", {
													className: "text-[11px] font-mono tabular-nums text-[#6B665D]",
													children: "Best size: 900 × 1350 px (2:3 portrait PNG)"
												})
											]
										})
									]
								})]
							}),
							(() => {
								const previewHeroBg = form.heroBackgroundImage.trim() || form.images[0] || "";
								const hasForegroundPngs = Boolean(form.heroPageImage.trim() || form.heroCoverImage.trim());
								const resolvedPreviewScrim = form.heroScrim === "default" ? storefrontSettings.heroScrim : form.heroScrim;
								const hasAnyBuyLink = Boolean(form.amazonUrl.trim() || form.secondaryUrl.trim() || form.buyLinks.some((b) => b.url.trim()));
								const previewScrimBottom = hasForegroundPngs ? resolvedPreviewScrim === "light" ? "linear-gradient(to top, rgba(14,12,10,0.28) 0%, transparent 38%)" : resolvedPreviewScrim === "deep" ? "linear-gradient(to top, rgba(10,10,9,0.68) 0%, rgba(10,10,9,0.28) 38%, rgba(10,10,9,0.14) 100%)" : "linear-gradient(to top, rgba(14,12,10,0.42) 0%, rgba(14,12,10,0.08) 28%, transparent 55%)" : resolvedPreviewScrim === "light" ? "linear-gradient(to top, rgba(15,14,13,0.68) 6%, rgba(15,14,13,0.22) 55%, rgba(15,14,13,0.08) 100%)" : resolvedPreviewScrim === "deep" ? "linear-gradient(to top, rgba(10,10,9,0.92) 15%, rgba(10,10,9,0.62) 60%, rgba(10,10,9,0.34) 100%)" : "linear-gradient(to top, rgba(15,14,13,0.82) 10%, rgba(15,14,13,0.44) 54%, rgba(15,14,13,0.14) 100%)";
								const previewScrimSide = hasForegroundPngs ? resolvedPreviewScrim === "light" ? "linear-gradient(to right, rgba(14,12,10,0.48) 0%, rgba(14,12,10,0.20) 38%, transparent 65%)" : resolvedPreviewScrim === "deep" ? "linear-gradient(to right, rgba(12,11,10,0.86) 0%, rgba(12,11,10,0.50) 44%, transparent 72%)" : "linear-gradient(to right, rgba(14,12,10,0.72) 0%, rgba(14,12,10,0.36) 40%, transparent 68%)" : resolvedPreviewScrim === "light" ? "linear-gradient(to right, rgba(14,13,12,0.45) 0%, rgba(14,13,12,0.18) 44%, transparent 78%)" : resolvedPreviewScrim === "deep" ? "linear-gradient(to right, rgba(12,11,10,0.86) 0%, rgba(12,11,10,0.48) 54%, transparent 88%)" : "linear-gradient(to right, rgba(14,13,12,0.72) 0%, rgba(14,13,12,0.34) 48%, transparent 82%)";
								return /* @__PURE__ */ jsxs("div", {
									className: "space-y-2.5 pt-2",
									children: [/* @__PURE__ */ jsxs("div", {
										className: "flex flex-wrap items-baseline justify-between gap-2",
										children: [/* @__PURE__ */ jsx("h4", {
											className: "text-xs font-semibold uppercase tracking-wider text-[#5A5751]",
											children: "Live Hero Banner Preview"
										}), /* @__PURE__ */ jsxs("span", {
											className: "text-[11px] text-[#736E65]",
											children: [
												"Matches the book's live page layout (",
												storefrontSettings.heroStyle === "modal" ? "Modal Card Style" : "Editorial Overlay Style",
												")"
											]
										})]
									}), /* @__PURE__ */ jsxs("div", {
										className: `relative overflow-hidden rounded-xl bg-[#1E2421] text-[#FAF8F4] min-h-[360px] lg:aspect-[16/8] flex flex-col ${storefrontSettings.heroStyle === "modal" ? "justify-center" : "justify-end"} p-6 sm:p-10`,
										children: [
											previewHeroBg ? /* @__PURE__ */ jsx(BookImage, {
												src: previewHeroBg,
												alt: form.title || "Book hero background preview",
												className: "w-full h-full object-cover absolute inset-0"
											}) : /* @__PURE__ */ jsx("div", {
												"aria-hidden": "true",
												className: "absolute inset-0",
												style: {
													backgroundColor: "#1E2421",
													backgroundImage: "radial-gradient(circle at 72% 34%, rgba(255,255,255,0.12) 0%, transparent 52%), repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 4px)"
												}
											}),
											/* @__PURE__ */ jsx("div", {
												"aria-hidden": "true",
												className: "absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/55 via-black/20 to-transparent pointer-events-none"
											}),
											/* @__PURE__ */ jsx("div", {
												"aria-hidden": "true",
												className: "absolute inset-0 pointer-events-none",
												style: { background: previewScrimBottom }
											}),
											/* @__PURE__ */ jsx("div", {
												"aria-hidden": "true",
												className: "absolute inset-0 pointer-events-none hidden lg:block",
												style: { background: previewScrimSide }
											}),
											/* @__PURE__ */ jsxs("div", {
												className: `relative z-10 w-full ${hasForegroundPngs ? "grid grid-cols-1 lg:grid-cols-12 items-end gap-6 lg:gap-5" : ""}`,
												children: [/* @__PURE__ */ jsxs("div", {
													className: `${hasForegroundPngs ? "lg:col-span-5 lg:pb-2" : "max-w-2xl"} space-y-3 ${storefrontSettings.heroStyle === "modal" ? "p-5 sm:p-6 rounded-2xl border border-white/20 bg-black/45 backdrop-blur-xl shadow-2xl" : ""}`,
													children: [
														(form.heroEyebrow.trim() || storefrontSettings.heroShowMeta) && /* @__PURE__ */ jsxs("div", {
															className: "space-y-1",
															children: [form.heroEyebrow.trim() && /* @__PURE__ */ jsx("p", {
																className: "text-[10px] sm:text-xs uppercase tracking-[0.2em] text-white/85 font-semibold",
																children: form.heroEyebrow.trim()
															}), storefrontSettings.heroShowMeta && /* @__PURE__ */ jsxs("p", {
																className: "text-[11px] uppercase tracking-[0.14em] text-[#E5DFD3]/90 font-medium",
																children: [
																	form.category || "Category",
																	" · ",
																	form.publicationYearStr || "2026",
																	" · ",
																	form.publisher.trim() || "h1 Publishing"
																]
															})]
														}),
														/* @__PURE__ */ jsxs("div", {
															className: "space-y-1.5",
															children: [
																/* @__PURE__ */ jsx("h5", {
																	className: "font-serif text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-[1.06] tracking-tight text-[#FAF8F4] drop-shadow-[0_2px_14px_rgba(0,0,0,0.45)]",
																	children: form.title.trim() || "Book Title Goes Here"
																}),
																/* @__PURE__ */ jsxs("p", {
																	className: "font-serif italic text-base sm:text-lg text-[#EAE4D8]/95",
																	children: ["by ", form.author.trim() || "Author Name"]
																}),
																form.heroTagline.trim() && /* @__PURE__ */ jsx("p", {
																	className: "text-sm sm:text-base font-medium text-[#FAF8F4]/95 leading-snug pt-0.5",
																	children: form.heroTagline.trim()
																})
															]
														}),
														storefrontSettings.heroShowDescription && form.heroSubtitle.trim() && /* @__PURE__ */ jsx("p", {
															className: "text-xs sm:text-sm text-[#EAE5DB]/92 leading-relaxed line-clamp-3",
															children: /* @__PURE__ */ jsx(InlineMarkdown, {
																text: form.heroSubtitle.trim(),
																tone: "dark",
																allowLinks: false
															})
														}),
														/* @__PURE__ */ jsxs("div", {
															className: "pt-1 flex flex-wrap gap-2",
															children: [
																/* @__PURE__ */ jsxs("span", {
																	className: "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F6E9C0] text-[#161615] text-xs font-semibold shadow-md whitespace-nowrap",
																	children: [/* @__PURE__ */ jsx("span", { children: settingsForm.heroExploreLabel || "Explore the Book" }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-3.5 h-3.5" })]
																}),
																settingsForm.heroShowAuthorBtn && /* @__PURE__ */ jsx("span", {
																	className: "inline-flex items-center px-3.5 py-2 rounded-lg border border-white/30 bg-black/35 text-white text-xs font-medium whitespace-nowrap",
																	children: settingsForm.heroAuthorBtnLabel || "Meet the Author"
																}),
																settingsForm.heroShowMoreBtn && hasAnyBuyLink && /* @__PURE__ */ jsxs("span", {
																	className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/30 bg-black/35 text-white text-xs font-medium whitespace-nowrap",
																	children: [/* @__PURE__ */ jsx(ShoppingBag, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: !settingsForm.heroMoreBtnLabel.trim() || settingsForm.heroMoreBtnLabel.trim() === "More Publications" ? "Buy Book" : settingsForm.heroMoreBtnLabel.trim() })]
																})
															]
														})
													]
												}), hasForegroundPngs && /* @__PURE__ */ jsxs("div", {
													className: "lg:col-span-7 flex items-end justify-center lg:justify-end gap-3 sm:gap-4",
													children: [form.heroPageImage.trim() && /* @__PURE__ */ jsx("img", {
														src: form.heroPageImage.trim(),
														alt: "Book page preview",
														referrerPolicy: "no-referrer",
														className: `${form.heroCoverImage.trim() ? "w-[55%] max-w-[340px] max-h-[240px]" : "w-[85%] max-w-[400px] max-h-[260px]"} h-auto object-contain object-bottom`
													}), form.heroCoverImage.trim() && /* @__PURE__ */ jsx("img", {
														src: form.heroCoverImage.trim(),
														alt: "Book cover preview",
														referrerPolicy: "no-referrer",
														className: `${form.heroPageImage.trim() ? "w-[41%] max-w-[240px] max-h-[290px]" : "w-[70%] max-w-[260px] max-h-[290px]"} h-auto object-contain object-bottom`
													})]
												})]
											})
										]
									})]
								});
							})()
						]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "space-y-6 border-t border-[#E5E1D8] pt-6",
						children: [
							/* @__PURE__ */ jsxs("div", {
								className: "space-y-0.5",
								children: [/* @__PURE__ */ jsx("h3", {
									className: "font-serif text-xl font-semibold text-[#161615]",
									children: "Book Details"
								}), /* @__PURE__ */ jsx("p", {
									className: "text-xs text-[#6B665D]",
									children: "Full edition information, long description, catalogue artwork, purchase links, and specifications shown below the Hero Banner."
								})]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "grid grid-cols-1 md:grid-cols-2 gap-5",
								children: [
									/* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5 md:col-span-2",
										children: [
											/* @__PURE__ */ jsxs("div", {
												className: "flex flex-wrap items-center justify-between gap-2",
												children: [/* @__PURE__ */ jsxs("label", {
													htmlFor: "prod-slug",
													className: "inline-flex items-center gap-1.5 text-xs font-medium text-[#45423D]",
													children: [/* @__PURE__ */ jsx(Globe, { className: "w-3.5 h-3.5 text-[#736E65]" }), /* @__PURE__ */ jsx("span", { children: "Book Web Link (English & non-English URL slug)" })]
												}), extractAsciiBookSlug(form.title) && /* @__PURE__ */ jsx("button", {
													type: "button",
													onClick: () => {
														setSlugManuallyEdited(false);
														setForm((prev) => ({
															...prev,
															slug: extractAsciiBookSlug(prev.title)
														}));
													},
													className: "text-[11px] font-medium text-[#7A3222] hover:underline cursor-pointer",
													children: "Auto-fill from title"
												})]
											}),
											/* @__PURE__ */ jsxs("div", {
												className: "flex items-stretch rounded-lg border border-[#D8D3C8] bg-[#FAFAF8] overflow-hidden focus-within:ring-2 focus-within:ring-[#161615]",
												children: [/* @__PURE__ */ jsx("span", {
													className: "hidden sm:inline-flex items-center px-3 bg-[#F3F1EC] border-r border-[#E5E1D8] font-mono text-xs text-[#6B665D] select-none",
													children: "h1publishing.com/books/"
												}), /* @__PURE__ */ jsx("input", {
													id: "prod-slug",
													type: "text",
													maxLength: 160,
													value: form.slug,
													onChange: (e) => {
														setSlugManuallyEdited(true);
														const cleaned = e.target.value.toLowerCase().replace(/[^a-z0-9-\s]/g, "").replace(/\s+/g, "-");
														setForm({
															...form,
															slug: cleaned
														});
													},
													placeholder: "e.g. aarachar-malayalam or architecture-of-light",
													className: "flex-1 px-3.5 py-2.5 text-sm font-mono bg-transparent focus:outline-none"
												})]
											}),
											form.title.trim() && !extractAsciiBookSlug(form.title) && !sanitizeBookSlug(form.slug) && /* @__PURE__ */ jsxs("p", {
												className: "text-[11px] text-[#9F3120]",
												children: [
													"Non-English title detected — enter an English or romanized web link above (e.g. ",
													/* @__PURE__ */ jsx("span", {
														className: "font-mono",
														children: "malayalam-edition"
													}),
													") so it has its own clean URL instead of falling back to ",
													/* @__PURE__ */ jsx("span", {
														className: "font-mono",
														children: "/books/edition"
													}),
													"."
												]
											}),
											/* @__PURE__ */ jsxs("p", {
												className: "text-[11px] text-[#736E65]",
												children: [
													"Live link:",
													" ",
													/* @__PURE__ */ jsxs("span", {
														className: "font-mono text-[#161615]",
														children: ["/books/", sanitizeBookSlug(form.slug) || extractAsciiBookSlug(form.title) || editingId || "book-domain-slug"]
													})
												]
											})
										]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "space-y-2 md:col-span-2",
										children: [
											/* @__PURE__ */ jsx("label", {
												htmlFor: "prod-category",
												className: "block text-xs font-medium text-[#45423D]",
												children: "Category (type any custom category or click a quick-pick below) *"
											}),
											/* @__PURE__ */ jsx("input", {
												id: "prod-category",
												type: "text",
												required: true,
												maxLength: 80,
												value: form.category,
												onChange: (e) => setForm({
													...form,
													category: e.target.value
												}),
												placeholder: "e.g. Photography Monographs",
												className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
											}),
											/* @__PURE__ */ jsx("div", {
												className: "flex flex-wrap gap-1.5 pt-0.5",
												children: suggestedCategories.map((cat) => {
													const isCurrent = form.category.trim() === cat;
													return /* @__PURE__ */ jsx("button", {
														type: "button",
														onClick: () => setForm({
															...form,
															category: cat
														}),
														className: `px-2.5 py-1 text-[11px] rounded-md border transition-colors cursor-pointer ${isCurrent ? "bg-[#161615] text-white border-[#161615]" : "bg-[#F3F1EC] text-[#45423D] border-[#E5E1D8] hover:bg-[#E7E3D8]"}`,
														children: cat
													}, cat);
												})
											})
										]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "grid grid-cols-1 sm:grid-cols-3 gap-4",
										children: [
											/* @__PURE__ */ jsxs("div", {
												className: "space-y-1.5",
												children: [/* @__PURE__ */ jsx("label", {
													htmlFor: "prod-pub-year",
													className: "block text-xs font-medium text-[#45423D]",
													children: "Publication Year"
												}), /* @__PURE__ */ jsx("input", {
													id: "prod-pub-year",
													type: "number",
													min: "1800",
													max: "2100",
													value: form.publicationYearStr,
													onChange: (e) => setForm({
														...form,
														publicationYearStr: e.target.value
													}),
													placeholder: "2026",
													className: "w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
												})]
											}),
											/* @__PURE__ */ jsxs("div", {
												className: "space-y-1.5",
												children: [/* @__PURE__ */ jsx("label", {
													htmlFor: "prod-publisher",
													className: "block text-xs font-medium text-[#45423D]",
													children: "Publisher Name"
												}), /* @__PURE__ */ jsx("input", {
													id: "prod-publisher",
													type: "text",
													maxLength: 120,
													value: form.publisher,
													onChange: (e) => setForm({
														...form,
														publisher: e.target.value
													}),
													placeholder: "h1 Publishing",
													className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
												})]
											}),
											/* @__PURE__ */ jsxs("div", {
												className: "space-y-1.5",
												children: [
													/* @__PURE__ */ jsx("label", {
														htmlFor: "prod-language",
														className: "block text-xs font-medium text-[#45423D]",
														children: "Language"
													}),
													/* @__PURE__ */ jsx("input", {
														id: "prod-language",
														list: "h1-language-suggestions",
														type: "text",
														maxLength: 40,
														value: form.language,
														onChange: (e) => setForm({
															...form,
															language: e.target.value
														}),
														placeholder: "Auto-detect (e.g. English)",
														className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
													}),
													/* @__PURE__ */ jsx("datalist", {
														id: "h1-language-suggestions",
														children: DEFAULT_LANGUAGES.map((lang) => /* @__PURE__ */ jsx("option", { value: lang }, lang))
													})
												]
											})
										]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "grid grid-cols-3 gap-3",
										children: [
											/* @__PURE__ */ jsxs("div", {
												className: "space-y-1.5",
												children: [/* @__PURE__ */ jsx("label", {
													htmlFor: "prod-isbn",
													className: "block text-xs font-medium text-[#45423D]",
													children: "ISBN"
												}), /* @__PURE__ */ jsx("input", {
													id: "prod-isbn",
													type: "text",
													value: form.isbn,
													onChange: (e) => setForm({
														...form,
														isbn: e.target.value
													}),
													placeholder: "978-1-...",
													className: "w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
												})]
											}),
											/* @__PURE__ */ jsxs("div", {
												className: "space-y-1.5",
												children: [/* @__PURE__ */ jsx("label", {
													htmlFor: "prod-pages",
													className: "block text-xs font-medium text-[#45423D]",
													children: "Pages"
												}), /* @__PURE__ */ jsx("input", {
													id: "prod-pages",
													type: "number",
													min: "1",
													max: "10000",
													value: form.pagesStr,
													onChange: (e) => setForm({
														...form,
														pagesStr: e.target.value
													}),
													className: "w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
												})]
											}),
											/* @__PURE__ */ jsxs("div", {
												className: "space-y-1.5",
												children: [/* @__PURE__ */ jsx("label", {
													htmlFor: "prod-format",
													className: "block text-xs font-medium text-[#45423D]",
													children: "Format"
												}), /* @__PURE__ */ jsx("input", {
													id: "prod-format",
													type: "text",
													value: form.format,
													onChange: (e) => setForm({
														...form,
														format: e.target.value
													}),
													className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
												})]
											})
										]
									})
								]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "space-y-1.5",
								children: [/* @__PURE__ */ jsxs("label", {
									htmlFor: "prod-desc",
									className: "block text-xs font-medium text-[#45423D]",
									children: [
										"Long Description *",
										" ",
										/* @__PURE__ */ jsx("span", {
											className: "font-normal text-[#736E65]",
											children: "(Full synopsis in Book Details — supports **bold** & *italic*)"
										})
									]
								}), /* @__PURE__ */ jsx("textarea", {
									id: "prod-desc",
									rows: 5,
									required: true,
									value: form.description,
									onChange: (e) => setForm({
										...form,
										description: e.target.value
									}),
									placeholder: "Full synopsis, paper weight, binding craftsmanship, and edition notes...",
									className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
								})]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "space-y-3 border-t border-[#ECE8DF] pt-5",
								children: [
									/* @__PURE__ */ jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ jsxs("label", {
											className: "text-xs font-medium text-[#45423D]",
											children: [
												"Catalogue Cover & Interior Gallery (",
												form.images.length,
												" / 10) — Image #1 appears on shelf cards & fallback backdrops *"
											]
										}), /* @__PURE__ */ jsx("div", {
											className: "flex flex-wrap gap-1.5",
											children: STUDIO_IMAGE_PRESETS.slice(0, 6).map((preset) => /* @__PURE__ */ jsxs("button", {
												type: "button",
												onClick: () => addImageToForm(preset.url),
												className: "px-2.5 py-1 text-[11px] bg-[#F3F1EC] hover:bg-[#E7E3D8] text-[#161615] rounded-md transition-colors cursor-pointer",
												children: ["+ ", preset.label]
											}, preset.url))
										})]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "flex flex-col sm:flex-row gap-2",
										children: [
											/* @__PURE__ */ jsx("input", {
												ref: coverFileInputRef,
												type: "file",
												accept: "image/jpeg,image/png,image/webp,image/avif,image/gif",
												onChange: (e) => void handleUploadCoverFile(e),
												className: "sr-only",
												"aria-label": "Upload book cover image file"
											}),
											/* @__PURE__ */ jsxs("button", {
												type: "button",
												disabled: uploadingImage || form.images.length >= 10,
												onClick: () => coverFileInputRef.current?.click(),
												className: "inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#B83B28] hover:bg-[#9F3120] disabled:opacity-50 text-white rounded-lg whitespace-nowrap cursor-pointer",
												children: [/* @__PURE__ */ jsx(Upload, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: uploadingImage ? "Uploading..." : "Upload Image" })]
											}),
											/* @__PURE__ */ jsx("input", {
												type: "text",
												value: newImageUrl,
												onChange: (e) => setNewImageUrl(e.target.value),
												placeholder: "Or paste image URL (https://... or /src/assets/images/...)",
												className: "flex-1 px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
											}),
											/* @__PURE__ */ jsxs("button", {
												type: "button",
												onClick: () => addImageToForm(newImageUrl, form.images.length === 0),
												className: "inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#161615] text-white rounded-lg hover:bg-[#2A2A28] whitespace-nowrap cursor-pointer",
												children: [/* @__PURE__ */ jsx(ImagePlus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Add URL" })]
											})
										]
									}),
									form.images.length === 0 ? /* @__PURE__ */ jsx("div", {
										className: "p-4 rounded-lg border border-dashed border-[#D8D3C8] bg-[#FAF8F4] text-xs text-[#6B665D]",
										children: "No images attached yet. Upload an image file or paste an image URL above — the first image becomes the catalogue cover."
									}) : /* @__PURE__ */ jsx("div", {
										className: "grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-2",
										children: form.images.map((url, idx) => /* @__PURE__ */ jsxs("div", {
											className: `relative group rounded-lg overflow-hidden aspect-[3/4] bg-[#F3F1EC] border ${idx === 0 ? "border-[#B83B28] ring-2 ring-[#B83B28]/25" : "border-[#E5E1D8]"}`,
											children: [
												/* @__PURE__ */ jsx(BookImage, {
													src: url,
													alt: `Product preview ${idx + 1}`,
													className: "w-full h-full object-cover"
												}),
												idx === 0 ? /* @__PURE__ */ jsx("span", {
													className: "absolute top-1.5 left-1.5 px-2 py-0.5 rounded bg-[#B83B28] text-white text-[10px] font-semibold tracking-wide uppercase shadow-xs",
													children: "Catalogue Cover"
												}) : /* @__PURE__ */ jsx("button", {
													type: "button",
													onClick: () => setImageAsCover(idx),
													className: "absolute top-1.5 left-1.5 px-2 py-0.5 rounded bg-black/75 hover:bg-[#161615] text-white text-[10px] font-medium cursor-pointer",
													children: "Set as Cover"
												}),
												/* @__PURE__ */ jsx("button", {
													type: "button",
													onClick: () => removeImageFromForm(idx),
													"aria-label": `Remove image ${idx + 1}`,
													className: "absolute top-1.5 right-1.5 w-7 h-7 rounded-md bg-black/75 text-white flex items-center justify-center hover:bg-[#B83B28] transition-colors cursor-pointer",
													children: /* @__PURE__ */ jsx(X, { className: "w-3.5 h-3.5" })
												}),
												form.images.length > 1 && /* @__PURE__ */ jsxs("div", {
													className: "absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1",
													children: [
														/* @__PURE__ */ jsx("button", {
															type: "button",
															disabled: idx === 0,
															onClick: () => moveImageInForm(idx, -1),
															"aria-label": `Move image ${idx + 1} earlier`,
															className: "w-7 h-7 rounded bg-black/70 disabled:opacity-35 text-white flex items-center justify-center hover:bg-black cursor-pointer",
															children: /* @__PURE__ */ jsx(ArrowLeft, { className: "w-3.5 h-3.5" })
														}),
														/* @__PURE__ */ jsxs("span", {
															className: "px-1.5 py-0.5 rounded bg-black/65 text-[10px] font-mono text-white",
															children: ["#", idx + 1]
														}),
														/* @__PURE__ */ jsx("button", {
															type: "button",
															disabled: idx === form.images.length - 1,
															onClick: () => moveImageInForm(idx, 1),
															"aria-label": `Move image ${idx + 1} later`,
															className: "w-7 h-7 rounded bg-black/70 disabled:opacity-35 text-white flex items-center justify-center hover:bg-black cursor-pointer",
															children: /* @__PURE__ */ jsx(ArrowRight, { className: "w-3.5 h-3.5" })
														})
													]
												})
											]
										}, `${url}-${idx}`))
									})
								]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "space-y-4 border-t border-[#ECE8DF] pt-5",
								children: [
									/* @__PURE__ */ jsxs("div", {
										className: "flex flex-wrap items-start justify-between gap-3",
										children: [/* @__PURE__ */ jsxs("div", {
											className: "space-y-0.5",
											children: [/* @__PURE__ */ jsxs("h4", {
												className: "font-serif text-lg font-semibold text-[#161615] flex items-center gap-2",
												children: [/* @__PURE__ */ jsx(ShoppingBag, { className: "w-4 h-4 text-[#B83B28]" }), /* @__PURE__ */ jsx("span", { children: "Buyable Links (Retailers & Bookstores)" })]
											}), /* @__PURE__ */ jsx("p", {
												className: "text-xs text-[#6B665D]",
												children: "Only books with direct links added here display Buy buttons on the Hero Banner and Book Details page."
											})]
										}), form.buyLinks.length < 6 && /* @__PURE__ */ jsxs("button", {
											type: "button",
											onClick: () => setForm((prev) => ({
												...prev,
												buyLinks: [...prev.buyLinks, {
													label: "",
													url: ""
												}]
											})),
											className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#FAF8F4] border border-[#D8D3C8] hover:border-[#161615] text-[#161615] rounded-lg cursor-pointer",
											children: [/* @__PURE__ */ jsx(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Add Buy Link" })]
										})]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "grid grid-cols-1 md:grid-cols-2 gap-4",
										children: [/* @__PURE__ */ jsxs("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ jsxs("label", {
												htmlFor: "prod-amazon-url",
												className: "block text-xs font-medium text-[#45423D]",
												children: [settingsForm.amazonLabel.trim() || "Amazon", " Link"]
											}), /* @__PURE__ */ jsx("input", {
												id: "prod-amazon-url",
												type: "url",
												maxLength: 600,
												value: form.amazonUrl,
												onChange: (e) => setForm({
													...form,
													amazonUrl: e.target.value
												}),
												placeholder: "https://www.amazon.com/dp/...",
												className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
											})]
										}), /* @__PURE__ */ jsxs("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ jsxs("label", {
												htmlFor: "prod-secondary-url",
												className: "block text-xs font-medium text-[#45423D]",
												children: [settingsForm.secondaryLabel.trim() || "Bookshop / Secondary Retailer", " Link"]
											}), /* @__PURE__ */ jsx("input", {
												id: "prod-secondary-url",
												type: "url",
												maxLength: 600,
												value: form.secondaryUrl,
												onChange: (e) => setForm({
													...form,
													secondaryUrl: e.target.value
												}),
												placeholder: "https://bookshop.org/books/...",
												className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
											})]
										})]
									}),
									form.buyLinks.length > 0 && /* @__PURE__ */ jsxs("div", {
										className: "space-y-2.5 pt-1",
										children: [/* @__PURE__ */ jsx("p", {
											className: "text-[11px] font-medium uppercase tracking-wider text-[#736E65]",
											children: "Additional Storefront & Edition Links"
										}), form.buyLinks.map((link, idx) => /* @__PURE__ */ jsxs("div", {
											className: "p-3.5 rounded-lg border border-[#E5E1D8] bg-[#FAF8F4] flex flex-col sm:flex-row gap-3 items-start",
											children: [/* @__PURE__ */ jsxs("div", {
												className: "flex-1 grid grid-cols-1 sm:grid-cols-5 gap-2.5 w-full",
												children: [/* @__PURE__ */ jsx("input", {
													type: "text",
													maxLength: 80,
													value: link.label,
													onChange: (e) => {
														const val = e.target.value;
														setForm((prev) => ({
															...prev,
															buyLinks: prev.buyLinks.map((row, i) => i === idx ? {
																...row,
																label: val
															} : row)
														}));
													},
													placeholder: "Store Name (e.g. Barnes & Noble, DC Books)",
													className: "sm:col-span-2 w-full px-3 py-2 text-xs font-medium bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
												}), /* @__PURE__ */ jsx("input", {
													type: "url",
													maxLength: 600,
													value: link.url,
													onChange: (e) => {
														const val = e.target.value;
														setForm((prev) => ({
															...prev,
															buyLinks: prev.buyLinks.map((row, i) => i === idx ? {
																...row,
																url: val
															} : row)
														}));
													},
													placeholder: "https://...",
													className: "sm:col-span-3 w-full px-3 py-2 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
												})]
											}), /* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => setForm((prev) => ({
													...prev,
													buyLinks: prev.buyLinks.filter((_, i) => i !== idx)
												})),
												"aria-label": `Remove buy link ${idx + 1}`,
												className: "w-8 h-8 rounded-md border border-[#D8D3C8] bg-white text-[#736E65] hover:text-[#B83B28] flex items-center justify-center shrink-0 cursor-pointer",
												children: /* @__PURE__ */ jsx(Trash2, { className: "w-3.5 h-3.5" })
											})]
										}, idx))]
									})
								]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "space-y-4 border-t border-[#ECE8DF] pt-5",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ jsxs("div", {
										className: "space-y-0.5",
										children: [/* @__PURE__ */ jsx("h4", {
											className: "font-serif text-lg font-semibold text-[#161615]",
											children: "Production Highlights Card"
										}), /* @__PURE__ */ jsx("p", {
											className: "text-xs text-[#6B665D]",
											children: "Customize the craft & binding rows shown beside Long Description on this book's page, or hide the card completely."
										})]
									}), /* @__PURE__ */ jsxs("label", {
										className: "inline-flex items-center gap-2.5 text-xs font-medium text-[#161615] cursor-pointer select-none",
										children: [/* @__PURE__ */ jsx("input", {
											type: "checkbox",
											checked: form.showProductionSpecs,
											onChange: (e) => setForm({
												...form,
												showProductionSpecs: e.target.checked
											}),
											className: "w-4 h-4 accent-[#B83B28]"
										}), /* @__PURE__ */ jsx("span", { children: form.showProductionSpecs ? "Visible on Book Page" : "Hidden (Removed)" })]
									})]
								}), form.showProductionSpecs && /* @__PURE__ */ jsxs("div", {
									className: "space-y-3",
									children: [/* @__PURE__ */ jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ jsxs("span", {
											className: "text-xs text-[#5A5751] font-medium",
											children: [
												"Highlight Rows (",
												form.productionSpecs.length,
												" / 6)"
											]
										}), /* @__PURE__ */ jsxs("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => setForm((prev) => ({
													...prev,
													productionSpecs: DEFAULT_PRODUCTION_SPECS.map((s) => ({ ...s }))
												})),
												className: "px-2.5 py-1 text-[11px] font-medium border border-[#D8D3C8] rounded-md text-[#45423D] hover:bg-[#F3F1EC] cursor-pointer",
												children: "Reset to Defaults"
											}), /* @__PURE__ */ jsxs("button", {
												type: "button",
												disabled: form.productionSpecs.length >= 6,
												onClick: () => setForm((prev) => ({
													...prev,
													productionSpecs: [...prev.productionSpecs, {
														title: "",
														detail: ""
													}]
												})),
												className: "inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#161615] disabled:opacity-40 text-white rounded-md hover:bg-[#2A2A28] cursor-pointer",
												children: [/* @__PURE__ */ jsx(Plus, { className: "w-3 h-3" }), /* @__PURE__ */ jsx("span", { children: "Add Row" })]
											})]
										})]
									}), form.productionSpecs.length === 0 ? /* @__PURE__ */ jsx("div", {
										className: "p-4 rounded-lg bg-[#FAF8F4] border border-[#E5E1D8] text-xs text-[#6B665D]",
										children: "No rows added — the Production Highlights card will be omitted on this book page. Click “Add Row” or “Reset to Defaults” to include highlights."
									}) : /* @__PURE__ */ jsx("div", {
										className: "space-y-2.5",
										children: form.productionSpecs.map((spec, idx) => /* @__PURE__ */ jsxs("div", {
											className: "p-3.5 rounded-lg border border-[#E5E1D8] bg-[#FAF8F4] flex flex-col sm:flex-row gap-3 items-start",
											children: [/* @__PURE__ */ jsxs("div", {
												className: "flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full",
												children: [/* @__PURE__ */ jsx("input", {
													type: "text",
													maxLength: 120,
													value: spec.title,
													onChange: (e) => {
														const val = e.target.value;
														setForm((prev) => ({
															...prev,
															productionSpecs: prev.productionSpecs.map((row, i) => i === idx ? {
																...row,
																title: val
															} : row)
														}));
													},
													placeholder: "Heading (e.g. Smyth-Sewn Binding)",
													className: "w-full px-3 py-2 text-xs font-medium bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
												}), /* @__PURE__ */ jsx("input", {
													type: "text",
													maxLength: 400,
													value: spec.detail,
													onChange: (e) => {
														const val = e.target.value;
														setForm((prev) => ({
															...prev,
															productionSpecs: prev.productionSpecs.map((row, i) => i === idx ? {
																...row,
																detail: val
															} : row)
														}));
													},
													placeholder: "Short craft or edition detail...",
													className: "w-full px-3 py-2 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
												})]
											}), /* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => setForm((prev) => ({
													...prev,
													productionSpecs: prev.productionSpecs.filter((_, i) => i !== idx)
												})),
												"aria-label": `Remove highlight row ${idx + 1}`,
												className: "w-8 h-8 rounded-md border border-[#D8D3C8] bg-white text-[#736E65] hover:text-[#B83B28] flex items-center justify-center shrink-0 cursor-pointer",
												children: /* @__PURE__ */ jsx(Trash2, { className: "w-3.5 h-3.5" })
											})]
										}, idx))
									})]
								})]
							})
						]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-4 border-t border-[#ECE8DF] pt-4",
						children: [/* @__PURE__ */ jsxs("label", {
							className: "inline-flex items-center gap-3 cursor-pointer select-none",
							children: [/* @__PURE__ */ jsx("input", {
								type: "checkbox",
								checked: form.isActive,
								onChange: (e) => setForm({
									...form,
									isActive: e.target.checked
								}),
								className: "w-4 h-4 accent-[#B83B28]"
							}), /* @__PURE__ */ jsxs("span", {
								className: "text-sm font-medium text-[#161615]",
								children: ["Published: ", form.isActive ? "Active (Visible on Website)" : "Draft (Hidden from Website)"]
							})]
						}), /* @__PURE__ */ jsxs("div", {
							className: "flex items-center gap-3",
							children: [/* @__PURE__ */ jsx("button", {
								type: "button",
								onClick: () => setFormOpen(false),
								className: "px-4 py-2 text-sm font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] cursor-pointer",
								children: "Cancel"
							}), /* @__PURE__ */ jsx("button", {
								type: "submit",
								disabled: saving,
								className: "px-5 py-2 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer",
								children: saving ? "Saving..." : editingId ? "Update Book" : "Create Book"
							})]
						})]
					})
				]
			}),
			activeTab === "catalog" && /* @__PURE__ */ jsxs("section", {
				"aria-label": "Catalog Inventory",
				className: "bg-white border border-[#E5E1D8] rounded-xl overflow-hidden",
				children: [/* @__PURE__ */ jsx("div", {
					className: "md:hidden divide-y divide-[#ECE8DF]",
					children: products.map((book) => /* @__PURE__ */ jsxs("div", {
						className: "p-4 space-y-3",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "flex items-start gap-3",
							children: [/* @__PURE__ */ jsx("div", {
								className: "w-14 aspect-[3/4] rounded-md overflow-hidden bg-[#F3F1EC] border border-[#E5E1D8] shrink-0",
								children: /* @__PURE__ */ jsx(BookImage, {
									src: book.images[0] || "",
									alt: book.title,
									className: "w-full h-full object-cover"
								})
							}), /* @__PURE__ */ jsxs("div", {
								className: "flex-1 min-w-0 space-y-1",
								children: [
									/* @__PURE__ */ jsx("p", {
										className: "text-[11px] text-[#736E65] truncate",
										children: book.category
									}),
									/* @__PURE__ */ jsx("p", {
										className: "font-serif text-base font-semibold text-[#161615] leading-snug line-clamp-2",
										children: book.title
									}),
									/* @__PURE__ */ jsxs("p", {
										className: "text-[11px] font-mono text-[#736E65] truncate",
										children: ["/books/", getBookSlug(book)]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "flex items-baseline gap-2 font-mono text-xs tabular-nums",
										children: [/* @__PURE__ */ jsx("span", {
											className: "font-semibold text-[#161615]",
											children: book.publicationYear || 2026
										}), /* @__PURE__ */ jsxs("span", {
											className: "text-[#736E65]",
											children: [
												"· ",
												book.images.length,
												" plates"
											]
										})]
									})
								]
							})]
						}), /* @__PURE__ */ jsxs("div", {
							className: "flex items-center justify-between gap-2 pt-1",
							children: [/* @__PURE__ */ jsx("button", {
								type: "button",
								onClick: () => void handleToggleActive(book),
								className: `inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium cursor-pointer ${book.isActive ? "text-[#1E6B47]" : "text-[#736E65]"}`,
								children: book.isActive ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx(Eye, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Active" })] }) : /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx(EyeOff, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Inactive" })] })
							}), /* @__PURE__ */ jsxs("div", {
								className: "inline-flex items-center gap-2",
								children: [/* @__PURE__ */ jsxs("button", {
									type: "button",
									onClick: () => openEditForm(book),
									"aria-label": `Edit ${book.title}`,
									className: "px-3 min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-[#E5E1D8] text-[#161615] hover:bg-[#F3F1EC] cursor-pointer",
									children: [/* @__PURE__ */ jsx(Edit3, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Edit" })]
								}), confirmDeleteId === book.id ? /* @__PURE__ */ jsxs("div", {
									className: "inline-flex items-center gap-1",
									children: [/* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: () => void handleDelete(book.id, book.title),
										className: "px-2.5 min-h-[36px] text-xs font-medium bg-[#B83B28] text-white rounded-md cursor-pointer",
										children: "Confirm"
									}), /* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: () => setConfirmDeleteId(null),
										className: "px-2 min-h-[36px] text-xs border border-[#D8D3C8] rounded-md cursor-pointer",
										children: "Cancel"
									})]
								}) : /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => setConfirmDeleteId(book.id),
									"aria-label": `Delete ${book.title}`,
									className: "w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E5E1D8] text-[#736E65] hover:text-[#B83B28] hover:border-[#EBC5BE] cursor-pointer",
									children: /* @__PURE__ */ jsx(Trash2, { className: "w-3.5 h-3.5" })
								})]
							})]
						})]
					}, book.id))
				}), /* @__PURE__ */ jsx("div", {
					className: "hidden md:block overflow-x-auto",
					children: /* @__PURE__ */ jsxs("table", {
						className: "w-full text-left border-collapse",
						children: [/* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", {
							className: "border-b border-[#E5E1D8] bg-[#FAF8F4] text-xs font-semibold text-[#5A5751]",
							children: [
								/* @__PURE__ */ jsx("th", {
									className: "py-3.5 px-4",
									children: "Edition"
								}),
								/* @__PURE__ */ jsx("th", {
									className: "py-3.5 px-4",
									children: "Category"
								}),
								/* @__PURE__ */ jsx("th", {
									className: "py-3.5 px-4 text-right",
									children: "Year"
								}),
								/* @__PURE__ */ jsx("th", {
									className: "py-3.5 px-4",
									children: "Publisher"
								}),
								/* @__PURE__ */ jsx("th", {
									className: "py-3.5 px-4",
									children: "Plates"
								}),
								/* @__PURE__ */ jsx("th", {
									className: "py-3.5 px-4",
									children: "Status"
								}),
								/* @__PURE__ */ jsx("th", {
									className: "py-3.5 px-4 text-right",
									children: "Actions"
								})
							]
						}) }), /* @__PURE__ */ jsx("tbody", {
							className: "divide-y divide-[#ECE8DF] text-sm",
							children: products.map((book) => /* @__PURE__ */ jsxs("tr", {
								className: "hover:bg-[#FAF8F4] transition-colors",
								children: [
									/* @__PURE__ */ jsx("td", {
										className: "py-3.5 px-4",
										children: /* @__PURE__ */ jsxs("div", {
											className: "flex items-center gap-3",
											children: [/* @__PURE__ */ jsx("div", {
												className: "w-10 aspect-[3/4] rounded-xs overflow-hidden bg-[#F3F1EC] border border-[#E5E1D8] shrink-0",
												children: /* @__PURE__ */ jsx(BookImage, {
													src: book.images[0] || "",
													alt: book.title,
													className: "w-full h-full object-cover"
												})
											}), /* @__PURE__ */ jsxs("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ jsx("p", {
													className: "font-serif font-semibold text-[#161615] truncate max-w-[260px]",
													children: book.title
												}), /* @__PURE__ */ jsxs("p", {
													className: "text-xs text-[#736E65] truncate max-w-[260px]",
													children: [
														book.author || "h1 Publishing",
														" · ",
														/* @__PURE__ */ jsxs("span", {
															className: "font-mono",
															children: ["/books/", getBookSlug(book)]
														})
													]
												})]
											})]
										})
									}),
									/* @__PURE__ */ jsx("td", {
										className: "py-3.5 px-4 text-xs text-[#45423D] whitespace-nowrap",
										children: book.category
									}),
									/* @__PURE__ */ jsx("td", {
										className: "py-3.5 px-4 text-right font-mono tabular-nums text-[#5A5751]",
										children: book.publicationYear || 2026
									}),
									/* @__PURE__ */ jsx("td", {
										className: "py-3.5 px-4 text-xs text-[#5A5751] whitespace-nowrap",
										children: book.publisher || "h1 Publishing"
									}),
									/* @__PURE__ */ jsx("td", {
										className: "py-3.5 px-4 font-mono text-xs tabular-nums text-[#5A5751]",
										children: book.images.length
									}),
									/* @__PURE__ */ jsx("td", {
										className: "py-3.5 px-4",
										children: /* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => void handleToggleActive(book),
											className: `inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${book.isActive ? "text-[#1E6B47]" : "text-[#736E65]"}`,
											children: book.isActive ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx(Eye, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Active" })] }) : /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx(EyeOff, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Inactive" })] })
										})
									}),
									/* @__PURE__ */ jsx("td", {
										className: "py-3.5 px-4 text-right whitespace-nowrap",
										children: /* @__PURE__ */ jsxs("div", {
											className: "inline-flex items-center gap-2",
											children: [/* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => openEditForm(book),
												"aria-label": `Edit ${book.title}`,
												className: "p-2 rounded-lg border border-[#E5E1D8] text-[#161615] hover:bg-[#F3F1EC] cursor-pointer",
												children: /* @__PURE__ */ jsx(Edit3, { className: "w-3.5 h-3.5" })
											}), confirmDeleteId === book.id ? /* @__PURE__ */ jsxs("div", {
												className: "inline-flex items-center gap-1",
												children: [/* @__PURE__ */ jsx("button", {
													type: "button",
													onClick: () => void handleDelete(book.id, book.title),
													className: "px-2.5 py-1.5 text-xs font-medium bg-[#B83B28] text-white rounded-md cursor-pointer",
													children: "Confirm"
												}), /* @__PURE__ */ jsx("button", {
													type: "button",
													onClick: () => setConfirmDeleteId(null),
													className: "px-2 py-1.5 text-xs border border-[#D8D3C8] rounded-md cursor-pointer",
													children: "Cancel"
												})]
											}) : /* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => setConfirmDeleteId(book.id),
												"aria-label": `Delete ${book.title}`,
												className: "p-2 rounded-lg border border-[#E5E1D8] text-[#736E65] hover:text-[#B83B28] hover:border-[#EBC5BE] cursor-pointer",
												children: /* @__PURE__ */ jsx(Trash2, { className: "w-3.5 h-3.5" })
											})]
										})
									})
								]
							}, book.id))
						})]
					})
				})]
			}),
			activeTab === "carousel" && /* @__PURE__ */ jsxs("section", {
				"aria-label": "Home Carousel Selection",
				className: "space-y-6",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-7 space-y-5",
						children: [
							/* @__PURE__ */ jsxs("div", {
								className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#ECE8DF] pb-4",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ jsx("h2", {
										className: "font-serif text-2xl font-semibold text-[#161615]",
										children: "Home Page Carousel Books"
									}), /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#6B665D] leading-relaxed",
										children: "Choose which active books appear in the Home page featured carousel and set their order. When none are manually selected, the carousel automatically displays your current active books."
									})]
								}), /* @__PURE__ */ jsx("div", {
									className: "flex flex-wrap items-center gap-2.5 shrink-0",
									children: carouselDraftIds.length > 0 && /* @__PURE__ */ jsx("button", {
										type: "button",
										disabled: savingAll,
										onClick: () => void saveAllStorefront({
											carouselBookIds: [],
											successMessage: "Home carousel reset to automatically show current active books."
										}),
										className: "px-3.5 py-2 text-xs font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] text-[#161615] cursor-pointer",
										children: "Reset to Auto"
									})
								})]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "space-y-2.5",
								children: [/* @__PURE__ */ jsxs("p", {
									className: "text-xs font-semibold uppercase tracking-wider text-[#5A5751]",
									children: [
										"Selected Order (",
										carouselDraftIds.length,
										" / 10)"
									]
								}), carouselDraftIds.length === 0 ? /* @__PURE__ */ jsxs("div", {
									className: "p-4 rounded-lg bg-[#FAF8F4] border border-[#E5E1D8] text-xs text-[#5A5751]",
									children: [
										"Automatic mode active — the carousel displays all currently active books (",
										products.filter((b) => b.isActive).length,
										") from your catalogue. Select specific books below to curate the carousel."
									]
								}) : /* @__PURE__ */ jsx("div", {
									className: "divide-y divide-[#ECE8DF] border border-[#E5E1D8] rounded-lg bg-[#FAF8F4]",
									children: carouselDraftIds.map((bookId, idx) => {
										const matched = products.find((b) => b.id === bookId);
										if (!matched) return /* @__PURE__ */ jsxs("div", {
											className: "p-3 flex items-center justify-between text-xs text-[#736E65]",
											children: [/* @__PURE__ */ jsxs("span", { children: [
												"Missing book ID (",
												bookId,
												")"
											] }), /* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => toggleCarouselBook(bookId),
												className: "text-[#B83B28] hover:underline cursor-pointer",
												children: "Remove"
											})]
										}, bookId);
										return /* @__PURE__ */ jsxs("div", {
											className: "p-3 flex items-center justify-between gap-3",
											children: [/* @__PURE__ */ jsxs("div", {
												className: "flex items-center gap-3 min-w-0",
												children: [
													/* @__PURE__ */ jsxs("span", {
														className: "font-mono text-xs text-[#736E65] w-5 tabular-nums",
														children: [idx + 1, "."]
													}),
													/* @__PURE__ */ jsx("div", {
														className: "w-9 aspect-[3/4] rounded-xs overflow-hidden bg-[#EFECE5] border border-[#E5E1D8] shrink-0",
														children: /* @__PURE__ */ jsx(BookImage, {
															src: matched.images[0] || "",
															alt: matched.title,
															className: "w-full h-full object-cover"
														})
													}),
													/* @__PURE__ */ jsxs("div", {
														className: "min-w-0",
														children: [/* @__PURE__ */ jsx("p", {
															className: "font-serif font-semibold text-sm text-[#161615] truncate",
															children: matched.title
														}), /* @__PURE__ */ jsxs("p", {
															className: "text-[11px] text-[#736E65] truncate",
															children: [
																matched.author || "h1 Publishing",
																" ·",
																" ",
																matched.isActive ? "Active" : "Draft (hidden publicly)"
															]
														})]
													})
												]
											}), /* @__PURE__ */ jsxs("div", {
												className: "flex items-center gap-1.5 shrink-0",
												children: [
													/* @__PURE__ */ jsx("button", {
														type: "button",
														disabled: idx === 0,
														onClick: () => moveCarouselBook(idx, -1),
														"aria-label": `Move ${matched.title} up`,
														className: "w-8 h-8 rounded-md border border-[#E5E1D8] bg-white disabled:opacity-35 flex items-center justify-center hover:bg-[#F3F1EC] cursor-pointer",
														children: /* @__PURE__ */ jsx(ArrowUp, { className: "w-3.5 h-3.5" })
													}),
													/* @__PURE__ */ jsx("button", {
														type: "button",
														disabled: idx === carouselDraftIds.length - 1,
														onClick: () => moveCarouselBook(idx, 1),
														"aria-label": `Move ${matched.title} down`,
														className: "w-8 h-8 rounded-md border border-[#E5E1D8] bg-white disabled:opacity-35 flex items-center justify-center hover:bg-[#F3F1EC] cursor-pointer",
														children: /* @__PURE__ */ jsx(ArrowDown, { className: "w-3.5 h-3.5" })
													}),
													/* @__PURE__ */ jsx("button", {
														type: "button",
														onClick: () => toggleCarouselBook(matched.id),
														"aria-label": `Remove ${matched.title} from carousel`,
														className: "w-8 h-8 rounded-md border border-[#E5E1D8] bg-white text-[#736E65] hover:text-[#B83B28] flex items-center justify-center cursor-pointer",
														children: /* @__PURE__ */ jsx(X, { className: "w-3.5 h-3.5" })
													})
												]
											})]
										}, bookId);
									})
								})]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "space-y-3 pt-2",
								children: [/* @__PURE__ */ jsx("p", {
									className: "text-xs font-semibold uppercase tracking-wider text-[#5A5751]",
									children: "Choose Books from Catalogue"
								}), /* @__PURE__ */ jsx("div", {
									className: "grid grid-cols-1 md:grid-cols-2 gap-3",
									children: products.map((book) => {
										const selected = carouselDraftIds.includes(book.id);
										return /* @__PURE__ */ jsxs("button", {
											type: "button",
											onClick: () => toggleCarouselBook(book.id),
											className: `p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${selected ? "border-[#161615] bg-[#FAF8F4]" : "border-[#E5E1D8] bg-white hover:border-[#C5BFB3]"}`,
											children: [/* @__PURE__ */ jsxs("div", {
												className: "flex items-center gap-3 min-w-0",
												children: [/* @__PURE__ */ jsx("div", {
													className: "w-10 aspect-[3/4] rounded-xs overflow-hidden bg-[#EFECE5] border border-[#E5E1D8] shrink-0",
													children: /* @__PURE__ */ jsx(BookImage, {
														src: book.images[0] || "",
														alt: book.title,
														className: "w-full h-full object-cover"
													})
												}), /* @__PURE__ */ jsxs("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ jsx("p", {
														className: "font-serif text-sm font-semibold text-[#161615] truncate",
														children: book.title
													}), /* @__PURE__ */ jsxs("p", {
														className: "text-[11px] text-[#736E65] truncate",
														children: [
															book.author || "h1 Publishing",
															" · ",
															book.isActive ? "Active" : "Draft"
														]
													})]
												})]
											}), /* @__PURE__ */ jsx("span", {
												className: `w-5 h-5 rounded border flex items-center justify-center shrink-0 ${selected ? "bg-[#161615] border-[#161615] text-white" : "border-[#C9C3B8] bg-white"}`,
												children: selected && /* @__PURE__ */ jsx(Check, { className: "w-3.5 h-3.5" })
											})]
										}, book.id);
									})
								})]
							})
						]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-7 space-y-5",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#ECE8DF] pb-4",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "space-y-1",
								children: [
									/* @__PURE__ */ jsx("h2", {
										className: "font-serif text-2xl font-semibold text-[#161615]",
										children: "Homepage Category Order"
									}),
									/* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#6B665D] leading-relaxed",
										children: "Arrange the order in which active book categories appear down the Home page, then click Save Category Order to publish immediately without touching other settings tabs."
									}),
									hasUnsavedCategoryOrder && /* @__PURE__ */ jsx("p", {
										className: "text-[11px] font-medium text-amber-800 pt-0.5",
										children: "Unsaved category order changes — click Save Category Order to publish."
									})
								]
							}), /* @__PURE__ */ jsxs("div", {
								className: "flex flex-wrap items-center gap-2.5 shrink-0",
								children: [/* @__PURE__ */ jsxs("button", {
									type: "button",
									disabled: savingOrder || savingAll,
									onClick: () => void saveCategoryOrderOnly(),
									className: `inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-60 ${hasUnsavedCategoryOrder ? "bg-[#B83B28] hover:bg-[#9E3120] text-white" : "bg-[#161615] hover:bg-[#2F2D2A] text-white"}`,
									children: [/* @__PURE__ */ jsx(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: savingOrder ? "Saving Order..." : "Save Category Order" })]
								}), settingsForm.homeCategoryOrder.length > 0 && /* @__PURE__ */ jsx("button", {
									type: "button",
									disabled: savingOrder || savingAll,
									onClick: () => void saveCategoryOrderOnly([], "Homepage book category order reset to default."),
									className: "px-3.5 py-2 text-xs font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] text-[#161615] cursor-pointer disabled:opacity-60",
									children: "Reset Default"
								})]
							})]
						}), orderedHomeCategories.length === 0 ? /* @__PURE__ */ jsx("div", {
							className: "p-4 rounded-lg bg-[#FAF8F4] border border-[#E5E1D8] text-xs text-[#5A5751]",
							children: "No book categories found yet. Add books to your catalogue to arrange category shelves."
						}) : /* @__PURE__ */ jsx("div", {
							className: "divide-y divide-[#ECE8DF] border border-[#E5E1D8] rounded-lg bg-[#FAF8F4]",
							children: orderedHomeCategories.map((cat, idx) => /* @__PURE__ */ jsxs("div", {
								className: "p-3.5 flex items-center justify-between gap-3",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "flex items-center gap-3 min-w-0",
									children: [/* @__PURE__ */ jsxs("span", {
										className: "font-mono text-xs text-[#736E65] w-5 tabular-nums",
										children: [idx + 1, "."]
									}), /* @__PURE__ */ jsxs("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ jsx("p", {
											className: "font-serif font-semibold text-sm sm:text-base text-[#161615] truncate",
											children: cat.label
										}), /* @__PURE__ */ jsxs("p", {
											className: "text-[11px] text-[#736E65]",
											children: [
												cat.active,
												" active ",
												cat.active === 1 ? "book" : "books",
												cat.total > cat.active ? ` · ${cat.total - cat.active} draft` : "",
												cat.active === 0 ? " (hidden until active)" : ""
											]
										})]
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: "flex items-center gap-1.5 shrink-0",
									children: [/* @__PURE__ */ jsx("button", {
										type: "button",
										disabled: idx === 0,
										onClick: () => moveHomeCategory(idx, -1),
										"aria-label": `Move ${cat.label} up`,
										className: "w-8 h-8 rounded-md border border-[#E5E1D8] bg-white disabled:opacity-35 flex items-center justify-center hover:bg-[#F3F1EC] cursor-pointer",
										children: /* @__PURE__ */ jsx(ArrowUp, { className: "w-3.5 h-3.5" })
									}), /* @__PURE__ */ jsx("button", {
										type: "button",
										disabled: idx === orderedHomeCategories.length - 1,
										onClick: () => moveHomeCategory(idx, 1),
										"aria-label": `Move ${cat.label} down`,
										className: "w-8 h-8 rounded-md border border-[#E5E1D8] bg-white disabled:opacity-35 flex items-center justify-center hover:bg-[#F3F1EC] cursor-pointer",
										children: /* @__PURE__ */ jsx(ArrowDown, { className: "w-3.5 h-3.5" })
									})]
								})]
							}, cat.label))
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-7 space-y-5",
						children: [
							/* @__PURE__ */ jsxs("div", {
								className: "border-b border-[#ECE8DF] pb-4 space-y-1",
								children: [/* @__PURE__ */ jsx("h2", {
									className: "font-serif text-2xl font-semibold text-[#161615]",
									children: "Homepage Newsletter / News Segment"
								}), /* @__PURE__ */ jsxs("p", {
									className: "text-xs text-[#6B665D] leading-relaxed",
									children: [
										"Display a customizable editorial dispatch banner on the Home page that links readers directly to a chosen release announcement on ",
										/* @__PURE__ */ jsx("span", {
											className: "font-mono text-[#161615]",
											children: "/news"
										}),
										"."
									]
								})]
							}),
							/* @__PURE__ */ jsxs("label", {
								className: "flex items-center justify-between gap-4 p-4 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] cursor-pointer",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "space-y-0.5",
									children: [/* @__PURE__ */ jsx("p", {
										className: "text-sm font-semibold text-[#161615]",
										children: "Show Newsletter Segment on Homepage"
									}), /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#6B665D]",
										children: "Toggle visibility of the editorial dispatch banner on the storefront landing page."
									})]
								}), /* @__PURE__ */ jsx("input", {
									type: "checkbox",
									checked: settingsForm.homeNewsletterEnabled,
									onChange: (e) => setSettingsForm((prev) => ({
										...prev,
										homeNewsletterEnabled: e.target.checked
									})),
									className: "w-4 h-4 accent-[#161615]"
								})]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "grid grid-cols-1 md:grid-cols-2 gap-4",
								children: [
									/* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5",
										children: [
											/* @__PURE__ */ jsx("label", {
												className: "text-xs font-medium text-[#45423D]",
												children: "Linked News Dispatch"
											}),
											/* @__PURE__ */ jsxs("select", {
												value: settingsForm.homeNewsletterNewsId,
												onChange: (e) => setSettingsForm((prev) => ({
													...prev,
													homeNewsletterNewsId: e.target.value
												})),
												className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]",
												children: [/* @__PURE__ */ jsx("option", {
													value: "",
													children: "Latest Published News Release (Auto)"
												}), newsPosts.map((post) => /* @__PURE__ */ jsxs("option", {
													value: post.id,
													children: [
														post.title,
														" (",
														post.publishedDate,
														")",
														!post.isPublished ? " — Draft" : ""
													]
												}, post.id))]
											}),
											/* @__PURE__ */ jsxs("p", {
												className: "text-[11px] text-[#736E65]",
												children: [
													"Clicking the CTA opens ",
													/* @__PURE__ */ jsx("span", {
														className: "font-mono",
														children: "/news"
													}),
													" scrolled directly to this release."
												]
											})
										]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5",
										children: [/* @__PURE__ */ jsx("label", {
											className: "text-xs font-medium text-[#45423D]",
											children: "Homepage Placement"
										}), /* @__PURE__ */ jsxs("select", {
											value: settingsForm.homeNewsletterPosition,
											onChange: (e) => setSettingsForm((prev) => ({
												...prev,
												homeNewsletterPosition: e.target.value === "bottom" ? "bottom" : "top"
											})),
											className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]",
											children: [/* @__PURE__ */ jsx("option", {
												value: "top",
												children: "Top — Directly below Hero Carousel"
											}), /* @__PURE__ */ jsx("option", {
												value: "bottom",
												children: "Bottom — Below Category Shelves"
											})]
										})]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5",
										children: [/* @__PURE__ */ jsx("label", {
											className: "text-xs font-medium text-[#45423D]",
											children: "Eyebrow Label"
										}), /* @__PURE__ */ jsx("input", {
											type: "text",
											maxLength: 80,
											value: settingsForm.homeNewsletterEyebrow,
											onChange: (e) => setSettingsForm((prev) => ({
												...prev,
												homeNewsletterEyebrow: e.target.value
											})),
											placeholder: "Press Dispatch",
											className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]"
										})]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5",
										children: [/* @__PURE__ */ jsx("label", {
											className: "text-xs font-medium text-[#45423D]",
											children: "CTA Button Label"
										}), /* @__PURE__ */ jsx("input", {
											type: "text",
											maxLength: 60,
											value: settingsForm.homeNewsletterCtaLabel,
											onChange: (e) => setSettingsForm((prev) => ({
												...prev,
												homeNewsletterCtaLabel: e.target.value
											})),
											placeholder: "Read Dispatch",
											className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]"
										})]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5 md:col-span-2",
										children: [/* @__PURE__ */ jsxs("label", {
											className: "text-xs font-medium text-[#45423D]",
											children: [
												"Custom Headline Override",
												" ",
												/* @__PURE__ */ jsx("span", {
													className: "text-[#8A8479] font-normal",
													children: "(optional — defaults to the selected news title)"
												})
											]
										}), /* @__PURE__ */ jsx("input", {
											type: "text",
											maxLength: 160,
											value: settingsForm.homeNewsletterTitle,
											onChange: (e) => setSettingsForm((prev) => ({
												...prev,
												homeNewsletterTitle: e.target.value
											})),
											placeholder: "Leave blank to inherit the linked news headline",
											className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]"
										})]
									}),
									/* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5 md:col-span-2",
										children: [/* @__PURE__ */ jsxs("label", {
											className: "text-xs font-medium text-[#45423D]",
											children: [
												"Custom Short Description Override",
												" ",
												/* @__PURE__ */ jsx("span", {
													className: "text-[#8A8479] font-normal",
													children: "(optional — defaults to the selected news summary)"
												})
											]
										}), /* @__PURE__ */ jsx("textarea", {
											rows: 2,
											maxLength: 400,
											value: settingsForm.homeNewsletterDescription,
											onChange: (e) => setSettingsForm((prev) => ({
												...prev,
												homeNewsletterDescription: e.target.value
											})),
											placeholder: "Leave blank to inherit the linked news summary",
											className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]"
										})]
									})
								]
							}),
							(() => {
								const publishedPosts = newsPosts.filter((p) => p.isPublished);
								const matched = settingsForm.homeNewsletterNewsId ? newsPosts.find((p) => p.id === settingsForm.homeNewsletterNewsId) ?? publishedPosts[0] ?? null : publishedPosts[0] ?? newsPosts[0] ?? null;
								const previewEyebrow = settingsForm.homeNewsletterEyebrow.trim() || "Press Dispatch";
								const previewTitle = settingsForm.homeNewsletterTitle.trim() || matched?.title || "Select or publish a news dispatch";
								const previewDesc = settingsForm.homeNewsletterDescription.trim() || matched?.summary || "";
								const previewCta = settingsForm.homeNewsletterCtaLabel.trim() || "Read Dispatch";
								return /* @__PURE__ */ jsxs("div", {
									className: "space-y-2 pt-1",
									children: [/* @__PURE__ */ jsxs("p", {
										className: "text-xs font-semibold uppercase tracking-wider text-[#5A5751]",
										children: ["Homepage Preview ", !settingsForm.homeNewsletterEnabled ? "(Currently Hidden)" : ""]
									}), /* @__PURE__ */ jsxs("div", {
										className: `bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${!settingsForm.homeNewsletterEnabled ? "opacity-50" : ""}`,
										children: [/* @__PURE__ */ jsxs("div", {
											className: "space-y-1 min-w-0",
											children: [
												/* @__PURE__ */ jsxs("div", {
													className: "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#7A3222]",
													children: [
														/* @__PURE__ */ jsx(Newspaper, {
															className: "w-3.5 h-3.5 shrink-0",
															strokeWidth: 1.75
														}),
														/* @__PURE__ */ jsx("span", { children: previewEyebrow }),
														matched?.publishedDate && /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("span", {
															className: "text-[#8A8479]",
															children: "·"
														}), /* @__PURE__ */ jsx("span", {
															className: "text-[#6B665D] tabular-nums",
															children: matched.publishedDate
														})] })
													]
												}),
												/* @__PURE__ */ jsx("p", {
													className: "font-serif text-base sm:text-lg font-semibold text-[#161615] truncate",
													children: previewTitle
												}),
												previewDesc && /* @__PURE__ */ jsx("p", {
													className: "text-xs text-[#5A5751] line-clamp-2",
													children: previewDesc
												})
											]
										}), /* @__PURE__ */ jsxs("span", {
											className: "inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#161615] text-white rounded-lg whitespace-nowrap shrink-0 self-start md:self-center",
											children: [/* @__PURE__ */ jsx("span", { children: previewCta }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-3.5 h-3.5" })]
										})]
									})]
								});
							})()
						]
					})
				]
			}),
			activeTab === "footer" && /* @__PURE__ */ jsx("section", {
				"aria-label": "Site Footer Content Customization",
				className: "space-y-6",
				children: /* @__PURE__ */ jsxs("form", {
					onSubmit: handleSaveSettings,
					className: "bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-8",
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#ECE8DF] pb-5",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ jsx("h2", {
									className: "font-serif text-2xl font-semibold text-[#161615]",
									children: "Site Footer Content"
								}), /* @__PURE__ */ jsx("p", {
									className: "text-xs text-[#6B665D] leading-relaxed",
									children: "Modify every line, link, editorial column, and copyright notice displayed in the site-wide footer. Changes appear immediately in the live preview below."
								})]
							}), /* @__PURE__ */ jsx("button", {
								type: "submit",
								disabled: savingAll,
								className: "px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center",
								children: savingAll ? "Saving All..." : "Save All Changes"
							})]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "space-y-2.5",
							children: [/* @__PURE__ */ jsx("p", {
								className: "text-xs font-semibold uppercase tracking-wider text-[#5A5751]",
								children: "Live Footer Preview"
							}), /* @__PURE__ */ jsx("div", {
								className: "border border-[#E5E1D8] rounded-xl overflow-hidden bg-[#F3F1EC] px-4 sm:px-7 py-6 space-y-5",
								children: (() => {
									const previewTitle = settingsForm.footerBrandTitle.trim();
									const previewTagline = settingsForm.footerTagline.trim();
									const showNav = settingsForm.footerShowNav && settingsForm.footerNavLinks.length > 0;
									const showCols = settingsForm.footerShowColumns && settingsForm.footerColumns.length > 0;
									const colCount = settingsForm.footerColumns.length;
									const colsGridClass = colCount === 1 ? "grid-cols-1" : colCount === 2 ? "grid-cols-1 md:grid-cols-2" : colCount >= 4 ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-4" : "grid-cols-1 md:grid-cols-3";
									const previewCopyright = settingsForm.footerCopyright.replace(/\{year\}/gi, String((/* @__PURE__ */ new Date()).getFullYear())).trim();
									const showBottom = settingsForm.footerShowSocial || Boolean(previewCopyright);
									if (!previewTitle && !previewTagline && !showNav && !showCols && !showBottom) return /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#736E65] text-center py-4",
										children: "All footer blocks are currently empty or hidden."
									});
									return /* @__PURE__ */ jsxs(Fragment, { children: [
										(previewTitle || previewTagline || showNav) && /* @__PURE__ */ jsxs("div", {
											className: `flex flex-col md:flex-row md:items-center justify-between gap-4 ${showCols || showBottom ? "pb-5 border-b border-[#E5E1D8]" : ""}`,
											children: [(previewTitle || previewTagline) && /* @__PURE__ */ jsxs("div", {
												className: "flex flex-wrap items-baseline gap-x-3 gap-y-1",
												children: [previewTitle && /* @__PURE__ */ jsx("span", {
													className: "font-serif text-lg font-semibold text-[#161615]",
													children: previewTitle
												}), previewTagline && /* @__PURE__ */ jsx("span", {
													className: "text-xs text-[#6B665D]",
													children: previewTagline
												})]
											}), showNav && /* @__PURE__ */ jsx("div", {
												className: "flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#45423D]",
												children: settingsForm.footerNavLinks.map((link, idx) => /* @__PURE__ */ jsx("span", { children: link.label.trim() || "Untitled" }, `prev-nav-${idx}`))
											})]
										}),
										showCols && /* @__PURE__ */ jsx("div", {
											className: `grid ${colsGridClass} gap-4 ${showBottom ? "py-4 border-b border-[#E5E1D8]" : ""} text-xs leading-relaxed text-[#5A5751]`,
											children: settingsForm.footerColumns.map((col, idx) => /* @__PURE__ */ jsxs("div", {
												className: "space-y-1",
												children: [col.heading.trim() && /* @__PURE__ */ jsx("p", {
													className: "font-semibold uppercase tracking-[0.12em] text-[#736E65] text-[10px]",
													children: col.heading.trim()
												}), col.body.trim() && /* @__PURE__ */ jsx("p", { children: col.body.trim() })]
											}, `prev-col-${idx}`))
										}),
										showBottom && /* @__PURE__ */ jsxs("div", {
											className: "flex flex-col md:flex-row items-start md:items-center justify-between gap-4",
											children: [settingsForm.footerShowSocial ? /* @__PURE__ */ jsxs("div", {
												className: "flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#5A5751] pointer-events-none",
												children: [/* @__PURE__ */ jsx(SocialLinksRow, { settings: {
													...settingsForm,
													updatedAt: storefrontSettings.updatedAt
												} }), settingsForm.contactEmail.trim() && /* @__PURE__ */ jsxs("span", {
													className: "inline-flex items-center gap-1.5",
													children: [/* @__PURE__ */ jsx(Mail, {
														className: "w-4 h-4",
														strokeWidth: 1.75
													}), /* @__PURE__ */ jsx("span", { children: settingsForm.contactEmail.trim() })]
												})]
											}) : /* @__PURE__ */ jsx("div", {}), previewCopyright && /* @__PURE__ */ jsx("span", {
												className: "text-xs text-[#8A8479]",
												children: previewCopyright
											})]
										})
									] });
								})()
							})]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "pt-2 border-t border-[#ECE8DF] space-y-4",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ jsx("h3", {
										className: "font-serif text-xl font-semibold text-[#161615]",
										children: "Editorial Columns"
									}), /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#6B665D]",
										children: "Edit the multi-column editorial blocks in the middle of the footer (up to 4 columns)."
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: "flex flex-wrap items-center gap-3",
									children: [
										/* @__PURE__ */ jsxs("label", {
											className: "inline-flex items-center gap-2 text-xs font-medium text-[#161615] cursor-pointer select-none",
											children: [/* @__PURE__ */ jsx("input", {
												type: "checkbox",
												checked: settingsForm.footerShowColumns,
												onChange: (e) => setSettingsForm((prev) => ({
													...prev,
													footerShowColumns: e.target.checked
												})),
												className: "w-4 h-4 accent-[#B83B28]"
											}), /* @__PURE__ */ jsx("span", { children: "Show Columns" })]
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => setSettingsForm((prev) => ({
												...prev,
												footerShowColumns: true,
												footerColumns: DEFAULT_FOOTER_COLUMNS.map((c) => ({ ...c }))
											})),
											className: "px-3 py-1.5 text-xs font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] text-[#45423D] whitespace-nowrap cursor-pointer",
											children: "Reset Defaults"
										}),
										settingsForm.footerColumns.length < 4 && /* @__PURE__ */ jsxs("button", {
											type: "button",
											onClick: addFooterColumn,
											className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg whitespace-nowrap cursor-pointer",
											children: [/* @__PURE__ */ jsx(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Add Column" })]
										})
									]
								})]
							}), settingsForm.footerColumns.length === 0 ? /* @__PURE__ */ jsx("div", {
								className: "p-6 rounded-xl border border-dashed border-[#D8D3C8] bg-[#FAF8F4] text-center space-y-2",
								children: /* @__PURE__ */ jsx("p", {
									className: "text-xs text-[#6B665D]",
									children: "No editorial columns configured. Add a column or reset to defaults."
								})
							}) : /* @__PURE__ */ jsx("div", {
								className: "grid grid-cols-1 lg:grid-cols-3 gap-4",
								children: settingsForm.footerColumns.map((col, idx) => /* @__PURE__ */ jsxs("div", {
									className: `p-4 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] space-y-3 ${!settingsForm.footerShowColumns ? "opacity-60" : ""}`,
									children: [
										/* @__PURE__ */ jsxs("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ jsxs("span", {
												className: "text-xs font-semibold text-[#161615]",
												children: ["Column ", idx + 1]
											}), /* @__PURE__ */ jsxs("div", {
												className: "flex items-center gap-1",
												children: [
													/* @__PURE__ */ jsx("button", {
														type: "button",
														disabled: idx === 0,
														onClick: () => moveFooterColumn(idx, -1),
														"aria-label": `Move column ${idx + 1} left`,
														className: "w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#5A5751] hover:text-[#161615] disabled:opacity-30 cursor-pointer",
														children: /* @__PURE__ */ jsx(ArrowLeft, { className: "w-3.5 h-3.5" })
													}),
													/* @__PURE__ */ jsx("button", {
														type: "button",
														disabled: idx === settingsForm.footerColumns.length - 1,
														onClick: () => moveFooterColumn(idx, 1),
														"aria-label": `Move column ${idx + 1} right`,
														className: "w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#5A5751] hover:text-[#161615] disabled:opacity-30 cursor-pointer",
														children: /* @__PURE__ */ jsx(ArrowRight, { className: "w-3.5 h-3.5" })
													}),
													/* @__PURE__ */ jsx("button", {
														type: "button",
														onClick: () => removeFooterColumn(idx),
														"aria-label": `Remove column ${idx + 1}`,
														className: "w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#736E65] hover:text-[#B83B28] cursor-pointer",
														children: /* @__PURE__ */ jsx(Trash2, { className: "w-3.5 h-3.5" })
													})
												]
											})]
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "space-y-1",
											children: [/* @__PURE__ */ jsx("label", {
												htmlFor: `footer-col-heading-${idx}`,
												className: "block text-xs font-medium text-[#45423D]",
												children: "Heading"
											}), /* @__PURE__ */ jsx("input", {
												id: `footer-col-heading-${idx}`,
												type: "text",
												maxLength: 80,
												value: col.heading,
												onChange: (e) => updateFooterColumn(idx, "heading", e.target.value),
												placeholder: "e.g. Bookmaking & Paper",
												className: "w-full px-3 py-2 text-xs bg-white border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
											})]
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "space-y-1",
											children: [/* @__PURE__ */ jsx("label", {
												htmlFor: `footer-col-body-${idx}`,
												className: "block text-xs font-medium text-[#45423D]",
												children: "Body Text"
											}), /* @__PURE__ */ jsx("textarea", {
												id: `footer-col-body-${idx}`,
												rows: 3,
												maxLength: 400,
												value: col.body,
												onChange: (e) => updateFooterColumn(idx, "body", e.target.value),
												placeholder: "Write editorial note, address, or imprint details...",
												className: "w-full px-3 py-2 text-xs leading-relaxed bg-white border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
											})]
										})
									]
								}, `edit-footer-col-${idx}`))
							})]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "pt-6 border-t border-[#ECE8DF] space-y-5",
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ jsx("h3", {
										className: "font-serif text-xl font-semibold text-[#161615]",
										children: "Brand Header & Navigation Links"
									}), /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#6B665D]",
										children: "Customize the imprint title, short descriptor, and navigation links shown along the top row of the footer."
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "grid grid-cols-1 md:grid-cols-2 gap-4",
									children: [/* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5",
										children: [/* @__PURE__ */ jsx("label", {
											htmlFor: "footer-brand-title",
											className: "block text-xs font-medium text-[#45423D]",
											children: "Footer Brand Title"
										}), /* @__PURE__ */ jsx("input", {
											id: "footer-brand-title",
											type: "text",
											maxLength: 80,
											value: settingsForm.footerBrandTitle,
											onChange: (e) => setSettingsForm((prev) => ({
												...prev,
												footerBrandTitle: e.target.value
											})),
											placeholder: "h1 Publishing",
											className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
										})]
									}), /* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5",
										children: [/* @__PURE__ */ jsx("label", {
											htmlFor: "footer-tagline",
											className: "block text-xs font-medium text-[#45423D]",
											children: "Footer Tagline"
										}), /* @__PURE__ */ jsx("input", {
											id: "footer-tagline",
											type: "text",
											maxLength: 200,
											value: settingsForm.footerTagline,
											onChange: (e) => setSettingsForm((prev) => ({
												...prev,
												footerTagline: e.target.value
											})),
											placeholder: "Independent literary & monograph publishing house",
											className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
										})]
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "space-y-3",
									children: [/* @__PURE__ */ jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-3",
										children: [/* @__PURE__ */ jsxs("label", {
											className: "inline-flex items-center gap-2 text-xs font-medium text-[#161615] cursor-pointer select-none",
											children: [/* @__PURE__ */ jsx("input", {
												type: "checkbox",
												checked: settingsForm.footerShowNav,
												onChange: (e) => setSettingsForm((prev) => ({
													...prev,
													footerShowNav: e.target.checked
												})),
												className: "w-4 h-4 accent-[#B83B28]"
											}), /* @__PURE__ */ jsx("span", { children: "Show Footer Navigation Links" })]
										}), /* @__PURE__ */ jsxs("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => setSettingsForm((prev) => ({
													...prev,
													footerShowNav: true,
													footerNavLinks: DEFAULT_FOOTER_NAV_LINKS.map((l) => ({ ...l }))
												})),
												className: "px-3 py-1.5 text-xs font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] text-[#45423D] whitespace-nowrap cursor-pointer",
												children: "Reset Defaults"
											}), settingsForm.footerNavLinks.length < 10 && /* @__PURE__ */ jsxs("button", {
												type: "button",
												onClick: addFooterNavLink,
												className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg whitespace-nowrap cursor-pointer",
												children: [/* @__PURE__ */ jsx(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Add Link" })]
											})]
										})]
									}), settingsForm.footerNavLinks.length === 0 ? /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#736E65] p-4 rounded-lg border border-dashed border-[#D8D3C8] bg-[#FAF8F4]",
										children: "No navigation links added."
									}) : /* @__PURE__ */ jsx("div", {
										className: "space-y-2.5",
										children: settingsForm.footerNavLinks.map((link, idx) => {
											const isInternal = (/* @__PURE__ */ new Set([
												"home",
												"books",
												"authors",
												"news",
												"about",
												"contact",
												"terms"
											])).has(link.target.toLowerCase());
											return /* @__PURE__ */ jsxs("div", {
												className: `grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center p-3 rounded-lg border border-[#E5E1D8] bg-[#FAF8F4] ${!settingsForm.footerShowNav ? "opacity-60" : ""}`,
												children: [
													/* @__PURE__ */ jsx("div", {
														className: "md:col-span-4",
														children: /* @__PURE__ */ jsx("input", {
															type: "text",
															maxLength: 60,
															"aria-label": `Footer link ${idx + 1} label`,
															value: link.label,
															onChange: (e) => updateFooterNavLink(idx, "label", e.target.value),
															placeholder: "Link Label (e.g. Books)",
															className: "w-full px-3 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
														})
													}),
													/* @__PURE__ */ jsx("div", {
														className: "md:col-span-3",
														children: /* @__PURE__ */ jsxs("select", {
															"aria-label": `Footer link ${idx + 1} destination type`,
															value: isInternal ? link.target.toLowerCase() : "__custom__",
															onChange: (e) => {
																const val = e.target.value;
																if (val === "__custom__") updateFooterNavLink(idx, "target", isInternal ? "https://" : link.target);
																else updateFooterNavLink(idx, "target", val);
															},
															className: "w-full px-3 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]",
															children: [
																/* @__PURE__ */ jsx("option", {
																	value: "home",
																	children: "Page: Home"
																}),
																/* @__PURE__ */ jsx("option", {
																	value: "books",
																	children: "Page: Books"
																}),
																/* @__PURE__ */ jsx("option", {
																	value: "authors",
																	children: "Page: Authors"
																}),
																/* @__PURE__ */ jsx("option", {
																	value: "news",
																	children: "Page: News"
																}),
																/* @__PURE__ */ jsx("option", {
																	value: "about",
																	children: "Page: About Us"
																}),
																/* @__PURE__ */ jsx("option", {
																	value: "contact",
																	children: "Page: Contact"
																}),
																/* @__PURE__ */ jsx("option", {
																	value: "terms",
																	children: "Page: Terms & Conditions"
																}),
																/* @__PURE__ */ jsx("option", {
																	value: "__custom__",
																	children: "Custom URL / Path"
																})
															]
														})
													}),
													/* @__PURE__ */ jsx("div", {
														className: "md:col-span-3",
														children: !isInternal ? /* @__PURE__ */ jsx("input", {
															type: "text",
															maxLength: 300,
															"aria-label": `Footer link ${idx + 1} custom URL`,
															value: link.target,
															onChange: (e) => updateFooterNavLink(idx, "target", e.target.value),
															placeholder: "https://example.com or /path",
															className: "w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
														}) : /* @__PURE__ */ jsxs("span", {
															className: "block px-2 text-[11px] font-mono text-[#736E65] truncate",
															children: ["/", link.target.toLowerCase() === "home" ? "" : link.target.toLowerCase()]
														})
													}),
													/* @__PURE__ */ jsxs("div", {
														className: "md:col-span-2 flex items-center justify-end gap-1",
														children: [
															/* @__PURE__ */ jsx("button", {
																type: "button",
																disabled: idx === 0,
																onClick: () => moveFooterNavLink(idx, -1),
																"aria-label": `Move link ${idx + 1} up`,
																className: "w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#5A5751] hover:text-[#161615] disabled:opacity-30 cursor-pointer",
																children: /* @__PURE__ */ jsx(ArrowUp, { className: "w-3.5 h-3.5" })
															}),
															/* @__PURE__ */ jsx("button", {
																type: "button",
																disabled: idx === settingsForm.footerNavLinks.length - 1,
																onClick: () => moveFooterNavLink(idx, 1),
																"aria-label": `Move link ${idx + 1} down`,
																className: "w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#5A5751] hover:text-[#161615] disabled:opacity-30 cursor-pointer",
																children: /* @__PURE__ */ jsx(ArrowDown, { className: "w-3.5 h-3.5" })
															}),
															/* @__PURE__ */ jsx("button", {
																type: "button",
																onClick: () => removeFooterNavLink(idx),
																"aria-label": `Remove link ${idx + 1}`,
																className: "w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#736E65] hover:text-[#B83B28] cursor-pointer",
																children: /* @__PURE__ */ jsx(Trash2, { className: "w-3.5 h-3.5" })
															})
														]
													})
												]
											}, `footer-nav-edit-${idx}`);
										})
									})]
								})
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "pt-6 border-t border-[#ECE8DF] space-y-4",
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ jsx("h3", {
										className: "font-serif text-xl font-semibold text-[#161615]",
										children: "Bottom Bar: Copyright, Email & Social Links"
									}), /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#6B665D]",
										children: "Customize the copyright line and choose whether social channels and the editorial email appear at the bottom of the footer."
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "grid grid-cols-1 md:grid-cols-2 gap-4",
									children: [/* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5",
										children: [
											/* @__PURE__ */ jsx("label", {
												htmlFor: "footer-copyright",
												className: "block text-xs font-medium text-[#45423D]",
												children: "Copyright Text"
											}),
											/* @__PURE__ */ jsx("input", {
												id: "footer-copyright",
												type: "text",
												maxLength: 160,
												value: settingsForm.footerCopyright,
												onChange: (e) => setSettingsForm((prev) => ({
													...prev,
													footerCopyright: e.target.value
												})),
												placeholder: "© {year} h1 Publishing. All rights reserved.",
												className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
											}),
											/* @__PURE__ */ jsxs("p", {
												className: "text-[11px] text-[#736E65]",
												children: [
													"Use ",
													/* @__PURE__ */ jsx("span", {
														className: "font-mono",
														children: "{year}"
													}),
													" to automatically insert the current year. Leave blank to hide."
												]
											})
										]
									}), /* @__PURE__ */ jsxs("div", {
										className: "space-y-1.5",
										children: [
											/* @__PURE__ */ jsx("label", {
												htmlFor: "footer-contact-email",
												className: "block text-xs font-medium text-[#45423D]",
												children: "Footer & Contact Email"
											}),
											/* @__PURE__ */ jsx("input", {
												id: "footer-contact-email",
												type: "email",
												maxLength: 160,
												value: settingsForm.contactEmail,
												onChange: (e) => setSettingsForm((prev) => ({
													...prev,
													contactEmail: e.target.value
												})),
												placeholder: "press@h1publishing.com",
												className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
											}),
											/* @__PURE__ */ jsx("p", {
												className: "text-[11px] text-[#736E65]",
												children: "Shared with About Us and Contact pages. Leave blank to hide email in footer."
											})
										]
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-4 pt-1",
									children: [/* @__PURE__ */ jsxs("label", {
										className: "inline-flex items-center gap-2 text-xs font-medium text-[#161615] cursor-pointer select-none",
										children: [/* @__PURE__ */ jsx("input", {
											type: "checkbox",
											checked: settingsForm.footerShowSocial,
											onChange: (e) => setSettingsForm((prev) => ({
												...prev,
												footerShowSocial: e.target.checked
											})),
											className: "w-4 h-4 accent-[#B83B28]"
										}), /* @__PURE__ */ jsx("span", { children: "Show Social Media Links & Email in Footer" })]
									}), /* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: () => setActiveTab("settings"),
										className: "text-xs font-medium text-[#7A3222] hover:underline whitespace-nowrap cursor-pointer",
										children: "Edit Social Media URLs in Settings →"
									})]
								})
							]
						}),
						/* @__PURE__ */ jsx("div", {
							className: "flex justify-end pt-4 border-t border-[#ECE8DF]",
							children: /* @__PURE__ */ jsx("button", {
								type: "submit",
								disabled: savingAll,
								className: "px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer",
								children: savingAll ? "Saving All..." : "Save All Changes"
							})
						})
					]
				})
			}),
			activeTab === "news" && /* @__PURE__ */ jsxs("section", {
				"aria-label": "News Releases Markdown Editor",
				className: "space-y-6",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E1D8] rounded-xl p-5",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ jsx("h2", {
								className: "font-serif text-xl font-semibold text-[#161615]",
								children: "New Book Release News (Markdown)"
							}), /* @__PURE__ */ jsxs("p", {
								className: "text-xs text-[#6B665D]",
								children: [
									"Create and customize release dispatches shown on the public",
									" ",
									/* @__PURE__ */ jsx("span", {
										className: "font-mono text-[#161615]",
										children: "/news"
									}),
									" page using full Markdown formatting."
								]
							})]
						}), /* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap items-center gap-2.5",
							children: [!hasCloudNews && /* @__PURE__ */ jsxs("button", {
								type: "button",
								disabled: seedingNews,
								onClick: handleSeedNews,
								className: "inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F3F1EC] border border-[#D8D3C8] text-[#161615] rounded-lg hover:bg-[#E7E3D8] transition-colors cursor-pointer",
								children: [/* @__PURE__ */ jsx(Database, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: seedingNews ? "Seeding..." : "Seed Starter News" })]
							}), /* @__PURE__ */ jsxs("button", {
								type: "button",
								onClick: openCreateNewsForm,
								className: "inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium bg-[#B83B28] hover:bg-[#9F3120] text-white rounded-lg transition-colors cursor-pointer",
								children: [/* @__PURE__ */ jsx(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: "New Release Post" })]
							})]
						})]
					}),
					newsFormOpen && /* @__PURE__ */ jsxs("form", {
						onSubmit: handleSaveNews,
						className: "bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-8 space-y-5",
						children: [
							/* @__PURE__ */ jsxs("div", {
								className: "flex items-center justify-between border-b border-[#ECE8DF] pb-4",
								children: [/* @__PURE__ */ jsx("h3", {
									className: "font-serif text-2xl font-semibold text-[#161615]",
									children: newsEditingId ? "Edit Release Post" : "New Release Dispatch"
								}), /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => setNewsFormOpen(false),
									"aria-label": "Close news editor",
									className: "w-9 h-9 rounded-lg border border-[#E5E1D8] flex items-center justify-center text-[#5A5751] hover:text-[#161615] cursor-pointer",
									children: /* @__PURE__ */ jsx(X, { className: "w-4 h-4" })
								})]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "grid grid-cols-1 md:grid-cols-3 gap-4",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "md:col-span-2 space-y-1.5",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "news-title",
										className: "block text-xs font-medium text-[#45423D]",
										children: "Headline *"
									}), /* @__PURE__ */ jsx("input", {
										id: "news-title",
										type: "text",
										required: true,
										maxLength: 160,
										value: newsForm.title,
										onChange: (e) => setNewsForm({
											...newsForm,
											title: e.target.value
										}),
										placeholder: "e.g. Winter Printing: Three Architectural Volumes",
										className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "news-date",
										className: "block text-xs font-medium text-[#45423D]",
										children: "Publication Date *"
									}), /* @__PURE__ */ jsx("input", {
										id: "news-date",
										type: "date",
										required: true,
										value: newsForm.publishedDate,
										onChange: (e) => setNewsForm({
											...newsForm,
											publishedDate: e.target.value
										}),
										className: "w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
									})]
								})]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "grid grid-cols-1 md:grid-cols-2 gap-4",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "news-summary",
										className: "block text-xs font-medium text-[#45423D]",
										children: "Short Summary (optional)"
									}), /* @__PURE__ */ jsx("input", {
										id: "news-summary",
										type: "text",
										maxLength: 400,
										value: newsForm.summary,
										onChange: (e) => setNewsForm({
											...newsForm,
											summary: e.target.value
										}),
										placeholder: "One-line summary shown under the headline",
										className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: "space-y-1.5",
									children: [
										/* @__PURE__ */ jsx("label", {
											htmlFor: "news-cover",
											className: "block text-xs font-medium text-[#45423D]",
											children: "Cover Image (Upload or URL, optional)"
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "flex flex-col sm:flex-row gap-2",
											children: [
												/* @__PURE__ */ jsx("input", {
													id: "news-cover",
													type: "text",
													maxLength: 2e3,
													value: newsForm.coverImage,
													onChange: (e) => setNewsForm({
														...newsForm,
														coverImage: e.target.value
													}),
													placeholder: "https://... or /media/...",
													className: "flex-1 px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
												}),
												/* @__PURE__ */ jsx("input", {
													ref: newsCoverInputRef,
													type: "file",
													accept: "image/jpeg,image/png,image/webp,image/avif,image/gif",
													onChange: handleUploadNewsCoverFile,
													className: "sr-only"
												}),
												/* @__PURE__ */ jsxs("button", {
													type: "button",
													disabled: uploadingNewsImage,
													onClick: () => newsCoverInputRef.current?.click(),
													className: "inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium bg-[#161615] hover:bg-[#7A3222] text-white rounded-lg disabled:opacity-50 shrink-0 cursor-pointer",
													children: [/* @__PURE__ */ jsx(Upload, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: uploadingNewsImage ? "Uploading..." : "Upload Image" })]
												})
											]
										}),
										newsForm.coverImage && /* @__PURE__ */ jsxs("div", {
											className: "pt-1 flex items-center gap-3",
											children: [/* @__PURE__ */ jsx(BookImage, {
												src: newsForm.coverImage,
												alt: "News cover preview",
												className: "w-20 h-14 object-cover rounded-md border border-[#E5E1D8] bg-[#F3F1EC]"
											}), /* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => setNewsForm({
													...newsForm,
													coverImage: ""
												}),
												className: "text-[11px] text-[#B83B28] hover:underline cursor-pointer",
												children: "Remove image"
											})]
										}),
										/* @__PURE__ */ jsx("div", {
											className: "flex flex-wrap gap-1.5 pt-1",
											children: STUDIO_IMAGE_PRESETS.slice(0, 3).map((preset) => /* @__PURE__ */ jsxs("button", {
												type: "button",
												onClick: () => setNewsForm({
													...newsForm,
													coverImage: preset.url
												}),
												className: "px-2 py-0.5 text-[11px] bg-[#F3F1EC] hover:bg-[#E7E3D8] text-[#45423D] rounded cursor-pointer",
												children: ["Use ", preset.label]
											}, preset.url))
										})
									]
								})]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "space-y-2.5 pt-2",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ jsxs("div", {
										className: "flex flex-wrap items-center gap-1",
										children: [
											/* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => insertMarkdownSnippet("## ", "", "Heading"),
												className: "px-2.5 py-1 text-xs font-mono bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
												children: "H2"
											}),
											/* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => insertMarkdownSnippet("### ", "", "Subheading"),
												className: "px-2.5 py-1 text-xs font-mono bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
												children: "H3"
											}),
											/* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => insertMarkdownSnippet("**", "**", "bold text"),
												className: "px-2.5 py-1 text-xs font-semibold bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
												children: "B"
											}),
											/* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => insertMarkdownSnippet("*", "*", "italic text"),
												className: "px-2.5 py-1 text-xs italic bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
												children: "I"
											}),
											/* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => insertMarkdownSnippet("\n- ", "", "List item"),
												className: "px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
												children: "List"
											}),
											/* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => insertMarkdownSnippet("\n> ", "", "Pull quote"),
												className: "px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
												children: "Quote"
											}),
											/* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => insertMarkdownSnippet("[", "](/books)", "Book Title"),
												className: "px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
												children: "Link"
											}),
											/* @__PURE__ */ jsx("button", {
												type: "button",
												onClick: () => insertMarkdownSnippet("\n---\n", "", ""),
												className: "px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
												children: "Divider"
											})
										]
									}), /* @__PURE__ */ jsx("div", {
										className: "inline-flex p-0.5 bg-[#EFECE5] rounded-lg text-xs",
										children: [
											"split",
											"write",
											"preview"
										].map((mode) => /* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => setNewsEditorMode(mode),
											className: `px-2.5 py-1 rounded-md capitalize cursor-pointer ${newsEditorMode === mode ? "bg-white text-[#161615] font-medium shadow-xs" : "text-[#5A5751]"}`,
											children: mode
										}, mode))
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: `grid gap-4 ${newsEditorMode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"}`,
									children: [newsEditorMode !== "preview" && /* @__PURE__ */ jsx("textarea", {
										ref: markdownTextareaRef,
										rows: 14,
										required: true,
										maxLength: 15e3,
										value: newsForm.markdownContent,
										onChange: (e) => setNewsForm({
											...newsForm,
											markdownContent: e.target.value
										}),
										"aria-label": "Markdown release content",
										placeholder: "Write release announcement in Markdown...",
										className: "w-full p-4 text-sm font-mono leading-relaxed bg-[#FAFAF8] border border-[#D8D3C8] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#161615]"
									}), newsEditorMode !== "write" && /* @__PURE__ */ jsxs("div", {
										className: "p-5 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] max-h-[420px] overflow-y-auto",
										children: [/* @__PURE__ */ jsx("p", {
											className: "text-[11px] font-mono uppercase tracking-wider text-[#736E65] mb-3 pb-2 border-b border-[#E5E1D8]",
											children: "Live Markdown Preview"
										}), /* @__PURE__ */ jsx(MarkdownRenderer, { content: newsForm.markdownContent })]
									})]
								})]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-4 border-t border-[#ECE8DF] pt-4",
								children: [/* @__PURE__ */ jsxs("label", {
									className: "inline-flex items-center gap-3 cursor-pointer select-none",
									children: [/* @__PURE__ */ jsx("input", {
										type: "checkbox",
										checked: newsForm.isPublished,
										onChange: (e) => setNewsForm({
											...newsForm,
											isPublished: e.target.checked
										}),
										className: "w-4 h-4 accent-[#B83B28]"
									}), /* @__PURE__ */ jsx("span", {
										className: "text-sm font-medium text-[#161615]",
										children: newsForm.isPublished ? "Published (Visible on /news)" : "Draft (Hidden from /news)"
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: "flex items-center gap-3",
									children: [/* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: () => setNewsFormOpen(false),
										className: "px-4 py-2 text-sm font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] cursor-pointer",
										children: "Cancel"
									}), /* @__PURE__ */ jsx("button", {
										type: "submit",
										disabled: savingNews,
										className: "px-5 py-2 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer",
										children: savingNews ? "Saving..." : newsEditingId ? "Update Release Post" : "Publish Release Post"
									})]
								})]
							})
						]
					}),
					/* @__PURE__ */ jsx("div", {
						className: "bg-white border border-[#E5E1D8] rounded-xl divide-y divide-[#ECE8DF]",
						children: newsPosts.map((post) => /* @__PURE__ */ jsxs("div", {
							className: "p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "space-y-1 min-w-0",
								children: [
									/* @__PURE__ */ jsxs("div", {
										className: "flex items-center gap-2 text-xs text-[#736E65]",
										children: [
											/* @__PURE__ */ jsx("span", {
												className: "font-mono tabular-nums",
												children: post.publishedDate
											}),
											/* @__PURE__ */ jsx("span", {
												"aria-hidden": "true",
												children: "·"
											}),
											/* @__PURE__ */ jsx("span", {
												className: post.isPublished ? "text-[#1E6B47] font-medium" : "text-[#736E65]",
												children: post.isPublished ? "Published" : "Draft"
											})
										]
									}),
									/* @__PURE__ */ jsx("h3", {
										className: "font-serif text-lg font-semibold text-[#161615] truncate",
										children: post.title
									}),
									post.summary && /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#5A5751] line-clamp-1",
										children: post.summary
									})
								]
							}), /* @__PURE__ */ jsxs("div", {
								className: "flex items-center gap-2 shrink-0",
								children: [
									/* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: () => void handleToggleNewsPublished(post),
										className: "px-3 min-h-[36px] text-xs font-medium rounded-lg border border-[#E5E1D8] text-[#161615] hover:bg-[#F3F1EC] cursor-pointer",
										children: post.isPublished ? "Unpublish" : "Publish"
									}),
									/* @__PURE__ */ jsxs("button", {
										type: "button",
										onClick: () => openEditNewsForm(post),
										className: "px-3 min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-[#E5E1D8] text-[#161615] hover:bg-[#F3F1EC] cursor-pointer",
										children: [/* @__PURE__ */ jsx(Edit3, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Edit MD" })]
									}),
									confirmDeleteNewsId === post.id ? /* @__PURE__ */ jsxs("div", {
										className: "inline-flex items-center gap-1",
										children: [/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => void handleDeleteNews(post.id, post.title),
											className: "px-2.5 min-h-[36px] text-xs font-medium bg-[#B83B28] text-white rounded-md cursor-pointer",
											children: "Confirm"
										}), /* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => setConfirmDeleteNewsId(null),
											className: "px-2 min-h-[36px] text-xs border border-[#D8D3C8] rounded-md cursor-pointer",
											children: "Cancel"
										})]
									}) : /* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: () => setConfirmDeleteNewsId(post.id),
										"aria-label": `Delete ${post.title}`,
										className: "w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E5E1D8] text-[#736E65] hover:text-[#B83B28] cursor-pointer",
										children: /* @__PURE__ */ jsx(Trash2, { className: "w-3.5 h-3.5" })
									})
								]
							})]
						}, post.id))
					})
				]
			}),
			activeTab === "users" && /* @__PURE__ */ jsxs("section", {
				"aria-label": "User Accounts and Admin Assignment",
				className: "space-y-6",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "bg-white border border-[#E5E1D8] rounded-xl p-6 space-y-4",
					children: [/* @__PURE__ */ jsxs("div", {
						className: "space-y-1",
						children: [/* @__PURE__ */ jsx("h2", {
							className: "font-serif text-xl font-semibold text-[#161615]",
							children: "Assign Admin Access Separately"
						}), /* @__PURE__ */ jsx("p", {
							className: "text-xs text-[#6B665D] leading-relaxed",
							children: "Signed-in Google accounts appear below automatically with their extracted full name and email. Assign or revoke administrator access independently of customer profiles."
						})]
					}), /* @__PURE__ */ jsxs("form", {
						onSubmit: handleManualGrantAdmin,
						className: "grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2",
						children: [
							/* @__PURE__ */ jsx("input", {
								type: "text",
								value: manualAdminUid,
								onChange: (e) => setManualAdminUid(e.target.value),
								placeholder: "Firebase User UID",
								"aria-label": "Firebase User UID",
								className: "px-3.5 py-2 text-xs font-mono bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
							}),
							/* @__PURE__ */ jsx("input", {
								type: "email",
								value: manualAdminEmail,
								onChange: (e) => setManualAdminEmail(e.target.value),
								placeholder: "User Email Address",
								"aria-label": "User Email Address",
								className: "px-3.5 py-2 text-xs bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
							}),
							/* @__PURE__ */ jsxs("button", {
								type: "submit",
								className: "inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer",
								children: [/* @__PURE__ */ jsx(ShieldCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Grant Admin by UID" })]
							})
						]
					})]
				}), /* @__PURE__ */ jsx("div", {
					className: "bg-white border border-[#E5E1D8] rounded-xl overflow-hidden",
					children: usersLoading ? /* @__PURE__ */ jsx("div", {
						className: "p-8 text-center text-sm text-[#6B665D]",
						children: "Loading registered user accounts..."
					}) : usersList.length === 0 ? /* @__PURE__ */ jsxs("div", {
						className: "p-8 text-center space-y-2",
						children: [
							/* @__PURE__ */ jsx(Users, {
								className: "w-7 h-7 text-[#8A8479] mx-auto",
								strokeWidth: 1.5
							}),
							/* @__PURE__ */ jsx("p", {
								className: "font-serif text-lg font-semibold text-[#161615]",
								children: "No registered accounts yet"
							}),
							/* @__PURE__ */ jsx("p", {
								className: "text-xs text-[#6B665D]",
								children: "Users who sign in with Google will have their full name and email saved here."
							})
						]
					}) : /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("div", {
						className: "md:hidden divide-y divide-[#ECE8DF]",
						children: usersList.map((usr) => {
							const isPrimaryOwner = isBootstrappedAdminEmail(usr.email);
							const isAssignedAdmin = adminsList.some((a) => a.uid === usr.uid);
							const hasAdminAccess = isPrimaryOwner || isAssignedAdmin;
							return /* @__PURE__ */ jsxs("div", {
								className: "p-4 space-y-2.5",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "flex items-start justify-between gap-2",
									children: [/* @__PURE__ */ jsxs("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ jsx("p", {
											className: "font-medium text-sm text-[#161615] truncate",
											children: usr.fullName
										}), /* @__PURE__ */ jsx("p", {
											className: "text-xs font-mono text-[#5A5751] truncate",
											children: usr.email
										})]
									}), /* @__PURE__ */ jsx("span", {
										className: "text-xs shrink-0",
										children: isPrimaryOwner ? /* @__PURE__ */ jsx("span", {
											className: "font-medium text-[#B83B28]",
											children: "Primary Admin"
										}) : isAssignedAdmin ? /* @__PURE__ */ jsx("span", {
											className: "font-medium text-[#1E6B47]",
											children: "Assigned Admin"
										}) : /* @__PURE__ */ jsx("span", {
											className: "text-[#6B665D]",
											children: "Customer"
										})
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: "flex items-center justify-between gap-2 pt-1",
									children: [/* @__PURE__ */ jsxs("div", {
										className: "flex flex-wrap items-center gap-2 min-w-0",
										children: [/* @__PURE__ */ jsx("span", {
											className: "text-[11px] font-mono text-[#8A8479] truncate max-w-[140px]",
											children: usr.uid
										}), !hasAdminAccess && /* @__PURE__ */ jsx("span", {
											className: `text-[11px] font-mono ${usr.termsAccepted ? "text-[#1E6B47]" : "text-[#8A8479]"}`,
											children: usr.termsAccepted ? `Terms v${usr.termsAcceptedVersion ?? 1}` : "Terms pending"
										})]
									}), !isPrimaryOwner && /* @__PURE__ */ jsx("button", {
										type: "button",
										disabled: roleUpdatingUid === usr.uid,
										onClick: () => void handleToggleAdminRole(usr, hasAdminAccess),
										className: `px-3 min-h-[36px] text-xs font-medium rounded-lg border transition-colors cursor-pointer ${hasAdminAccess ? "border-[#EBC5BE] text-[#B83B28] hover:bg-[#FDF2F0]" : "border-[#D8D3C8] text-[#161615] hover:bg-[#161615] hover:text-white"}`,
										children: roleUpdatingUid === usr.uid ? "Updating..." : hasAdminAccess ? "Revoke Admin" : "Assign Admin"
									})]
								})]
							}, usr.uid);
						})
					}), /* @__PURE__ */ jsx("div", {
						className: "hidden md:block overflow-x-auto",
						children: /* @__PURE__ */ jsxs("table", {
							className: "w-full text-left border-collapse",
							children: [/* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", {
								className: "border-b border-[#E5E1D8] bg-[#FAF8F4] text-xs font-semibold text-[#5A5751]",
								children: [
									/* @__PURE__ */ jsx("th", {
										className: "py-3.5 px-4",
										children: "Full Name"
									}),
									/* @__PURE__ */ jsx("th", {
										className: "py-3.5 px-4",
										children: "Email Address"
									}),
									/* @__PURE__ */ jsx("th", {
										className: "py-3.5 px-4",
										children: "UID"
									}),
									/* @__PURE__ */ jsx("th", {
										className: "py-3.5 px-4",
										children: "Terms"
									}),
									/* @__PURE__ */ jsx("th", {
										className: "py-3.5 px-4",
										children: "Role"
									}),
									/* @__PURE__ */ jsx("th", {
										className: "py-3.5 px-4 text-right",
										children: "Admin Assignment"
									})
								]
							}) }), /* @__PURE__ */ jsx("tbody", {
								className: "divide-y divide-[#ECE8DF] text-sm",
								children: usersList.map((usr) => {
									const isPrimaryOwner = isBootstrappedAdminEmail(usr.email);
									const isAssignedAdmin = adminsList.some((a) => a.uid === usr.uid);
									const hasAdminAccess = isPrimaryOwner || isAssignedAdmin;
									return /* @__PURE__ */ jsxs("tr", {
										className: "hover:bg-[#FAF8F4] transition-colors",
										children: [
											/* @__PURE__ */ jsx("td", {
												className: "py-3.5 px-4 font-medium text-[#161615]",
												children: usr.fullName
											}),
											/* @__PURE__ */ jsx("td", {
												className: "py-3.5 px-4 text-xs font-mono text-[#45423D]",
												children: usr.email
											}),
											/* @__PURE__ */ jsx("td", {
												className: "py-3.5 px-4 text-xs font-mono text-[#736E65] max-w-[160px] truncate",
												children: usr.uid
											}),
											/* @__PURE__ */ jsx("td", {
												className: "py-3.5 px-4 text-xs font-mono",
												children: hasAdminAccess ? /* @__PURE__ */ jsx("span", {
													className: "text-[#736E65]",
													children: "Exempt (Admin)"
												}) : usr.termsAccepted ? /* @__PURE__ */ jsxs("span", {
													className: "text-[#1E6B47]",
													children: [
														"v",
														usr.termsAcceptedVersion ?? 1,
														".0 Accepted"
													]
												}) : /* @__PURE__ */ jsx("span", {
													className: "text-[#8A8479]",
													children: "Pending"
												})
											}),
											/* @__PURE__ */ jsx("td", {
												className: "py-3.5 px-4 text-xs",
												children: isPrimaryOwner ? /* @__PURE__ */ jsx("span", {
													className: "font-medium text-[#B83B28]",
													children: "Primary Admin"
												}) : isAssignedAdmin ? /* @__PURE__ */ jsx("span", {
													className: "font-medium text-[#1E6B47]",
													children: "Assigned Admin"
												}) : /* @__PURE__ */ jsx("span", {
													className: "text-[#6B665D]",
													children: "Customer"
												})
											}),
											/* @__PURE__ */ jsx("td", {
												className: "py-3.5 px-4 text-right whitespace-nowrap",
												children: isPrimaryOwner ? /* @__PURE__ */ jsx("span", {
													className: "text-xs text-[#8A8479]",
													children: "Owner Account"
												}) : /* @__PURE__ */ jsx("button", {
													type: "button",
													disabled: roleUpdatingUid === usr.uid,
													onClick: () => void handleToggleAdminRole(usr, hasAdminAccess),
													className: `px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${hasAdminAccess ? "border-[#EBC5BE] text-[#B83B28] hover:bg-[#FDF2F0]" : "border-[#D8D3C8] text-[#161615] hover:bg-[#161615] hover:text-white"}`,
													children: roleUpdatingUid === usr.uid ? "Updating..." : hasAdminAccess ? "Revoke Admin" : "Assign Admin"
												})
											})
										]
									}, usr.uid);
								})
							})]
						})
					})] })
				})]
			}),
			activeTab === "settings" && /* @__PURE__ */ jsx("section", {
				"aria-label": "Buying Options Settings",
				children: /* @__PURE__ */ jsxs("form", {
					onSubmit: handleSaveSettings,
					className: "bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-6",
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: "space-y-1 border-b border-[#ECE8DF] pb-4",
							children: [/* @__PURE__ */ jsx("h2", {
								className: "font-serif text-2xl font-semibold text-[#161615]",
								children: "Book Hero Buying Options & Retailer Labels"
							}), /* @__PURE__ */ jsx("p", {
								className: "text-xs text-[#6B665D] leading-relaxed",
								children: "Customize the button labels used when direct purchase URLs are provided on a book. Books without explicit buying links will automatically hide purchase buttons so readers are never sent to retailer search pages."
							})]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "grid grid-cols-1 md:grid-cols-2 gap-6",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "p-5 rounded-xl border border-[#E5E1D8] space-y-4",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ jsx("h3", {
										className: "font-serif text-lg font-semibold text-[#161615]",
										children: "Option 1 · Amazon Label"
									}), /* @__PURE__ */ jsxs("label", {
										className: "inline-flex items-center gap-2 text-xs font-medium text-[#161615] cursor-pointer",
										children: [/* @__PURE__ */ jsx("input", {
											type: "checkbox",
											checked: settingsForm.amazonEnabled,
											onChange: (e) => setSettingsForm({
												...settingsForm,
												amazonEnabled: e.target.checked
											}),
											className: "w-4 h-4 accent-[#B83B28]"
										}), /* @__PURE__ */ jsx("span", { children: "Enabled" })]
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "set-amazon-label",
										className: "block text-xs font-medium text-[#45423D]",
										children: "Button Label *"
									}), /* @__PURE__ */ jsx("input", {
										id: "set-amazon-label",
										type: "text",
										maxLength: 80,
										required: settingsForm.amazonEnabled,
										value: settingsForm.amazonLabel,
										onChange: (e) => setSettingsForm({
											...settingsForm,
											amazonLabel: e.target.value
										}),
										placeholder: "Buy on Amazon",
										className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
									})]
								})]
							}), /* @__PURE__ */ jsxs("div", {
								className: "p-5 rounded-xl border border-[#E5E1D8] space-y-4",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ jsx("h3", {
										className: "font-serif text-lg font-semibold text-[#161615]",
										children: "Option 2 · Secondary Retailer Label"
									}), /* @__PURE__ */ jsxs("label", {
										className: "inline-flex items-center gap-2 text-xs font-medium text-[#161615] cursor-pointer",
										children: [/* @__PURE__ */ jsx("input", {
											type: "checkbox",
											checked: settingsForm.secondaryEnabled,
											onChange: (e) => setSettingsForm({
												...settingsForm,
												secondaryEnabled: e.target.checked
											}),
											className: "w-4 h-4 accent-[#B83B28]"
										}), /* @__PURE__ */ jsx("span", { children: "Enabled" })]
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "set-secondary-label",
										className: "block text-xs font-medium text-[#45423D]",
										children: "Button Label *"
									}), /* @__PURE__ */ jsx("input", {
										id: "set-secondary-label",
										type: "text",
										maxLength: 80,
										required: settingsForm.secondaryEnabled,
										value: settingsForm.secondaryLabel,
										onChange: (e) => setSettingsForm({
											...settingsForm,
											secondaryLabel: e.target.value
										}),
										placeholder: "Buy on Bookshop.org",
										className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
									})]
								})]
							})]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "p-5 rounded-xl border border-[#E5E1D8] space-y-5",
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ jsx("h3", {
										className: "font-serif text-lg font-semibold text-[#161615]",
										children: "Contact Email & Social Media Channels"
									}), /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#6B665D]",
										children: "Toggle any social platform on or off to show or hide it across the footer, About Us, and Contact pages. Additional platforms remain hidden until enabled with a valid URL."
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "space-y-1.5 max-w-md",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "set-contact-email",
										className: "block text-xs font-medium text-[#45423D]",
										children: "Editorial Contact Email"
									}), /* @__PURE__ */ jsx("input", {
										id: "set-contact-email",
										type: "email",
										maxLength: 160,
										value: settingsForm.contactEmail,
										onChange: (e) => setSettingsForm({
											...settingsForm,
											contactEmail: e.target.value
										}),
										placeholder: "press@h1publishing.com",
										className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
									})]
								}),
								/* @__PURE__ */ jsx("div", {
									className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4",
									children: SOCIAL_PLATFORMS.map((platform) => {
										const enabled = Boolean(settingsForm[platform.enabledKey]);
										const urlValue = String(settingsForm[platform.urlKey] ?? "");
										return /* @__PURE__ */ jsxs("div", {
											className: `p-3.5 rounded-lg border space-y-2.5 transition-colors ${enabled ? "border-[#D8D3C8] bg-[#FAF8F4]" : "border-[#ECE8DF] bg-white opacity-85"}`,
											children: [/* @__PURE__ */ jsxs("div", {
												className: "flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ jsx("span", {
													className: "text-xs font-semibold text-[#161615]",
													children: platform.label
												}), /* @__PURE__ */ jsxs("label", {
													className: "inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none",
													children: [/* @__PURE__ */ jsx("input", {
														type: "checkbox",
														checked: enabled,
														onChange: (e) => setSettingsForm({
															...settingsForm,
															[platform.enabledKey]: e.target.checked
														}),
														className: "w-4 h-4 accent-[#B83B28]"
													}), /* @__PURE__ */ jsx("span", {
														className: enabled ? "text-[#1E6B47]" : "text-[#736E65]",
														children: enabled ? "Shown" : "Hidden"
													})]
												})]
											}), /* @__PURE__ */ jsx("input", {
												type: "text",
												maxLength: 600,
												"aria-label": `${platform.label} URL`,
												value: urlValue,
												onChange: (e) => setSettingsForm({
													...settingsForm,
													[platform.urlKey]: e.target.value
												}),
												placeholder: platform.placeholder,
												className: "w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
											})]
										}, platform.id);
									})
								})
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "p-5 rounded-xl border border-[#E5E1D8] space-y-5",
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ jsx("h3", {
										className: "font-serif text-lg font-semibold text-[#161615]",
										children: "Book Hero & Modal Customization"
									}), /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#6B665D]",
										children: "Customize how the full-viewport book cover hero frames its typography, action buttons, and optional interactive edition modal."
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "grid grid-cols-1 md:grid-cols-3 gap-4",
									children: [
										/* @__PURE__ */ jsxs("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ jsx("label", {
												htmlFor: "set-hero-style",
												className: "block text-xs font-medium text-[#45423D]",
												children: "Hero Layout Mode"
											}), /* @__PURE__ */ jsxs("select", {
												id: "set-hero-style",
												value: settingsForm.heroStyle,
												onChange: (e) => setSettingsForm({
													...settingsForm,
													heroStyle: e.target.value
												}),
												className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]",
												children: [/* @__PURE__ */ jsx("option", {
													value: "editorial",
													children: "Editorial Bottom Composition"
												}), /* @__PURE__ */ jsx("option", {
													value: "modal",
													children: "Centered Translucent Glass Modal"
												})]
											})]
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ jsx("label", {
												htmlFor: "set-hero-scrim",
												className: "block text-xs font-medium text-[#45423D]",
												children: "Default Cover Scrim Contrast"
											}), /* @__PURE__ */ jsxs("select", {
												id: "set-hero-scrim",
												value: settingsForm.heroScrim,
												onChange: (e) => setSettingsForm({
													...settingsForm,
													heroScrim: e.target.value
												}),
												className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]",
												children: [
													/* @__PURE__ */ jsx("option", {
														value: "light",
														children: "Light Scrim"
													}),
													/* @__PURE__ */ jsx("option", {
														value: "balanced",
														children: "Balanced Editorial Scrim"
													}),
													/* @__PURE__ */ jsx("option", {
														value: "deep",
														children: "Deep Contrast Scrim"
													})
												]
											})]
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ jsx("label", {
												htmlFor: "set-hero-explore-action",
												className: "block text-xs font-medium text-[#45423D]",
												children: "Primary Button Action"
											}), /* @__PURE__ */ jsxs("select", {
												id: "set-hero-explore-action",
												value: settingsForm.heroExploreAction,
												onChange: (e) => setSettingsForm({
													...settingsForm,
													heroExploreAction: e.target.value
												}),
												className: "w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]",
												children: [/* @__PURE__ */ jsx("option", {
													value: "scroll",
													children: "Scroll to Book Dossier"
												}), /* @__PURE__ */ jsx("option", {
													value: "modal",
													children: "Open Quick Edition Modal"
												})]
											})]
										})
									]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "grid grid-cols-1 md:grid-cols-3 gap-4",
									children: [
										/* @__PURE__ */ jsxs("div", {
											className: "p-3.5 rounded-lg border border-[#ECE8DF] bg-[#FAF8F4] space-y-2",
											children: [/* @__PURE__ */ jsx("span", {
												className: "block text-xs font-semibold text-[#161615]",
												children: "Primary CTA Label"
											}), /* @__PURE__ */ jsx("input", {
												type: "text",
												maxLength: 60,
												"aria-label": "Primary CTA Label",
												value: settingsForm.heroExploreLabel,
												onChange: (e) => setSettingsForm({
													...settingsForm,
													heroExploreLabel: e.target.value
												}),
												placeholder: "Explore the Book",
												className: "w-full px-3 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
											})]
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "p-3.5 rounded-lg border border-[#ECE8DF] bg-[#FAF8F4] space-y-2",
											children: [/* @__PURE__ */ jsxs("div", {
												className: "flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ jsx("span", {
													className: "text-xs font-semibold text-[#161615]",
													children: "Author Button"
												}), /* @__PURE__ */ jsxs("label", {
													className: "inline-flex items-center gap-1.5 text-xs cursor-pointer",
													children: [/* @__PURE__ */ jsx("input", {
														type: "checkbox",
														checked: settingsForm.heroShowAuthorBtn,
														onChange: (e) => setSettingsForm({
															...settingsForm,
															heroShowAuthorBtn: e.target.checked
														}),
														className: "w-3.5 h-3.5 accent-[#B83B28]"
													}), /* @__PURE__ */ jsx("span", { children: "Show" })]
												})]
											}), /* @__PURE__ */ jsx("input", {
												type: "text",
												maxLength: 60,
												"aria-label": "Author Button Label",
												value: settingsForm.heroAuthorBtnLabel,
												onChange: (e) => setSettingsForm({
													...settingsForm,
													heroAuthorBtnLabel: e.target.value
												}),
												placeholder: "Meet the Author",
												className: "w-full px-3 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
											})]
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "p-3.5 rounded-lg border border-[#ECE8DF] bg-[#FAF8F4] space-y-2",
											children: [/* @__PURE__ */ jsxs("div", {
												className: "flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ jsx("span", {
													className: "text-xs font-semibold text-[#161615]",
													children: "Hero Buy Button"
												}), /* @__PURE__ */ jsxs("label", {
													className: "inline-flex items-center gap-1.5 text-xs cursor-pointer",
													children: [/* @__PURE__ */ jsx("input", {
														type: "checkbox",
														checked: settingsForm.heroShowMoreBtn,
														onChange: (e) => setSettingsForm({
															...settingsForm,
															heroShowMoreBtn: e.target.checked
														}),
														className: "w-3.5 h-3.5 accent-[#B83B28]"
													}), /* @__PURE__ */ jsx("span", { children: "Show" })]
												})]
											}), /* @__PURE__ */ jsx("input", {
												type: "text",
												maxLength: 60,
												"aria-label": "Hero Buy Button Label",
												value: settingsForm.heroMoreBtnLabel,
												onChange: (e) => setSettingsForm({
													...settingsForm,
													heroMoreBtnLabel: e.target.value
												}),
												placeholder: "Buy Book",
												className: "w-full px-3 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
											})]
										})
									]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "flex flex-wrap items-center gap-6 pt-1 text-xs font-medium text-[#161615]",
									children: [/* @__PURE__ */ jsxs("label", {
										className: "inline-flex items-center gap-2 cursor-pointer select-none",
										children: [/* @__PURE__ */ jsx("input", {
											type: "checkbox",
											checked: settingsForm.heroShowMeta,
											onChange: (e) => setSettingsForm({
												...settingsForm,
												heroShowMeta: e.target.checked
											}),
											className: "w-4 h-4 accent-[#B83B28]"
										}), /* @__PURE__ */ jsx("span", { children: "Show Genre · Year · Publisher Line" })]
									}), /* @__PURE__ */ jsxs("label", {
										className: "inline-flex items-center gap-2 cursor-pointer select-none",
										children: [/* @__PURE__ */ jsx("input", {
											type: "checkbox",
											checked: settingsForm.heroShowDescription,
											onChange: (e) => setSettingsForm({
												...settingsForm,
												heroShowDescription: e.target.checked
											}),
											className: "w-4 h-4 accent-[#B83B28]"
										}), /* @__PURE__ */ jsx("span", { children: "Show Description Excerpt in Hero" })]
									})]
								})
							]
						}),
						/* @__PURE__ */ jsx("div", {
							className: "flex justify-end pt-2 border-t border-[#ECE8DF]",
							children: /* @__PURE__ */ jsx("button", {
								type: "submit",
								disabled: savingAll,
								className: "px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer",
								children: savingAll ? "Saving All..." : "Save All Changes"
							})
						})
					]
				})
			}),
			activeTab === "terms" && /* @__PURE__ */ jsx("section", {
				"aria-label": "Terms and Conditions Editor",
				children: /* @__PURE__ */ jsxs("form", {
					onSubmit: handleSaveSettings,
					className: "bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-6",
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap items-start justify-between gap-4 border-b border-[#ECE8DF] pb-4",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ jsx("h2", {
									className: "font-serif text-2xl font-semibold text-[#161615]",
									children: "Terms & Conditions (Markdown)"
								}), /* @__PURE__ */ jsxs("p", {
									className: "text-xs text-[#6B665D] leading-relaxed",
									children: [
										"Edit the public ",
										/* @__PURE__ */ jsx("span", {
											className: "font-mono text-[#161615]",
											children: "/terms"
										}),
										" page and the post-sign-in agreement shown to new non-admin readers. Verified Administrator accounts bypass this prompt automatically."
									]
								})]
							}), /* @__PURE__ */ jsx("button", {
								type: "submit",
								disabled: savingAll,
								className: "px-4 py-2 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer",
								children: savingAll ? "Saving All..." : "Save All Changes"
							})]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "grid grid-cols-1 md:grid-cols-2 gap-4",
							children: [/* @__PURE__ */ jsxs("label", {
								className: "flex items-start gap-3 p-4 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] cursor-pointer select-none",
								children: [/* @__PURE__ */ jsx("input", {
									type: "checkbox",
									checked: settingsForm.termsEnabled,
									onChange: (e) => setSettingsForm((prev) => ({
										...prev,
										termsEnabled: e.target.checked
									})),
									className: "mt-0.5 w-4 h-4 accent-[#B83B28]"
								}), /* @__PURE__ */ jsxs("span", {
									className: "space-y-0.5",
									children: [/* @__PURE__ */ jsx("span", {
										className: "block text-sm font-medium text-[#161615]",
										children: "Enable Public /terms Page"
									}), /* @__PURE__ */ jsx("span", {
										className: "block text-xs text-[#6B665D]",
										children: "Makes the full Terms & Conditions readable at h1publishing.com/terms and from Footer links."
									})]
								})]
							}), /* @__PURE__ */ jsxs("label", {
								className: "flex items-start gap-3 p-4 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] cursor-pointer select-none",
								children: [/* @__PURE__ */ jsx("input", {
									type: "checkbox",
									checked: settingsForm.termsRequiredForNewUsers,
									onChange: (e) => setSettingsForm((prev) => ({
										...prev,
										termsRequiredForNewUsers: e.target.checked
									})),
									className: "mt-0.5 w-4 h-4 accent-[#B83B28]"
								}), /* @__PURE__ */ jsxs("span", {
									className: "space-y-0.5",
									children: [/* @__PURE__ */ jsx("span", {
										className: "block text-sm font-medium text-[#161615]",
										children: "Prompt New Non-Admin Users After Google Sign-In"
									}), /* @__PURE__ */ jsx("span", {
										className: "block text-xs text-[#6B665D]",
										children: "Requires new reader accounts (and accounts behind the current version) to accept before continuing. Ignored for admins."
									})]
								})]
							})]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "grid grid-cols-1 md:grid-cols-12 gap-4 items-end",
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "md:col-span-5 space-y-1.5",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "terms-title",
										className: "block text-xs font-medium text-[#45423D]",
										children: "Document Title *"
									}), /* @__PURE__ */ jsx("input", {
										id: "terms-title",
										type: "text",
										required: true,
										maxLength: 160,
										value: settingsForm.termsTitle,
										onChange: (e) => setSettingsForm((prev) => ({
											...prev,
											termsTitle: e.target.value
										})),
										placeholder: "Terms & Conditions",
										className: "w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "md:col-span-3 space-y-1.5",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "terms-date",
										className: "block text-xs font-medium text-[#45423D]",
										children: "Effective / Updated Date"
									}), /* @__PURE__ */ jsx("input", {
										id: "terms-date",
										type: "date",
										maxLength: 40,
										value: settingsForm.termsUpdatedDate,
										onChange: (e) => setSettingsForm((prev) => ({
											...prev,
											termsUpdatedDate: e.target.value
										})),
										className: "w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "md:col-span-2 space-y-1.5",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "terms-version",
										className: "block text-xs font-medium text-[#45423D]",
										children: "Version #"
									}), /* @__PURE__ */ jsx("input", {
										id: "terms-version",
										type: "number",
										min: 1,
										max: 1e4,
										value: settingsForm.termsVersion,
										onChange: (e) => setSettingsForm((prev) => ({
											...prev,
											termsVersion: Math.max(1, Math.min(1e4, Number(e.target.value) || 1))
										})),
										className: "w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
									})]
								}),
								/* @__PURE__ */ jsx("div", {
									className: "md:col-span-2",
									children: /* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: () => setSettingsForm((prev) => ({
											...prev,
											termsVersion: Math.min(1e4, (prev.termsVersion || 1) + 1),
											termsUpdatedDate: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
										})),
										title: "Increment version number so existing non-admin readers are prompted to accept the updated terms",
										className: "w-full px-3 py-2.5 text-xs font-medium border border-[#D8D3C8] bg-[#F3F1EC] hover:bg-[#E7E3D8] text-[#161615] rounded-lg transition-colors whitespace-nowrap cursor-pointer",
										children: "Bump Version"
									})
								})
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "space-y-2.5",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "flex flex-wrap items-center gap-1",
									children: [
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => insertTermsMarkdownSnippet("## ", "", "Section Heading"),
											className: "px-2.5 py-1 text-xs font-mono bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
											children: "H2"
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => insertTermsMarkdownSnippet("### ", "", "Subsection"),
											className: "px-2.5 py-1 text-xs font-mono bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
											children: "H3"
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => insertTermsMarkdownSnippet("**", "**", "bold clause"),
											className: "px-2.5 py-1 text-xs font-semibold bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
											children: "B"
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => insertTermsMarkdownSnippet("*", "*", "emphasized text"),
											className: "px-2.5 py-1 text-xs italic bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
											children: "I"
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => insertTermsMarkdownSnippet("\n- ", "", "Policy bullet"),
											className: "px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
											children: "List"
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => insertTermsMarkdownSnippet("\n> ", "", "Important notice"),
											className: "px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
											children: "Quote"
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => insertTermsMarkdownSnippet("[", "](/books)", "Browse Books"),
											className: "px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
											children: "Link"
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => insertTermsMarkdownSnippet("\n---\n", "", ""),
											className: "px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer",
											children: "Divider"
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => setSettingsForm((prev) => ({
												...prev,
												termsTitle: "Terms & Conditions",
												termsContent: "## 1. Welcome to h1 Publishing\n\nBy accessing **h1publishing.com** or signing in with your Google account, you agree to abide by these Terms & Conditions. If you do not agree, please decline and sign out.\n\n## 2. Reader Accounts & Sign-In\n\n- Reader accounts authenticate via verified Google Sign-In.\n- Your display name and verified email address are stored solely to maintain your reader profile and press preferences.\n- You are responsible for keeping your Google credentials secure and providing accurate profile details.\n\n## 3. Editorial Content & Intellectual Property\n\n- All book synopses, monographs, interior plates, essays, typography, and press dispatches published on h1 Publishing remain the intellectual property of h1 Publishing and its respective authors.\n- You may browse, read, and share links to public pages for personal, non-commercial use. Automated scraping, redistribution, or commercial reproduction without written permission is prohibited.\n\n## 4. Third-Party Bookseller Links\n\n- Purchasing links on edition pages direct you to independent external retailers (such as Amazon or Bookshop.org).\n- Any purchases made on third-party websites are governed by those retailers' own terms, pricing, shipping policies, and privacy notices.\n\n## 5. Acceptable Use\n\nYou agree not to misuse the platform, attempt unauthorized access to administrative workspaces or private records, or submit harmful links, automated abuse, or deceptive content.\n\n## 6. Updates & Contact\n\nh1 Publishing may revise these Terms & Conditions as our publishing house evolves. Questions regarding these terms or rights inquiries can be directed to [press@h1publishing.com](mailto:press@h1publishing.com)."
											})),
											className: "px-2.5 py-1 text-xs border border-[#D8D3C8] text-[#5A5751] hover:bg-[#F3F1EC] rounded cursor-pointer ml-1",
											children: "Reset Default Copy"
										})
									]
								}), /* @__PURE__ */ jsx("div", {
									className: "inline-flex p-0.5 bg-[#EFECE5] rounded-lg text-xs",
									children: [
										"split",
										"write",
										"preview"
									].map((mode) => /* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: () => setTermsEditorMode(mode),
										className: `px-2.5 py-1 rounded-md capitalize cursor-pointer ${termsEditorMode === mode ? "bg-white text-[#161615] font-medium shadow-xs" : "text-[#5A5751]"}`,
										children: mode
									}, mode))
								})]
							}), /* @__PURE__ */ jsxs("div", {
								className: `grid gap-4 ${termsEditorMode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"}`,
								children: [termsEditorMode !== "preview" && /* @__PURE__ */ jsx("textarea", {
									ref: termsTextareaRef,
									rows: 16,
									required: true,
									maxLength: 15e3,
									value: settingsForm.termsContent,
									onChange: (e) => setSettingsForm((prev) => ({
										...prev,
										termsContent: e.target.value
									})),
									"aria-label": "Terms and Conditions Markdown content",
									placeholder: "Write Terms & Conditions in Markdown...",
									className: "w-full p-4 text-sm font-mono leading-relaxed bg-[#FAFAF8] border border-[#D8D3C8] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#161615]"
								}), termsEditorMode !== "write" && /* @__PURE__ */ jsxs("div", {
									className: "p-5 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] max-h-[460px] overflow-y-auto",
									children: [/* @__PURE__ */ jsxs("p", {
										className: "text-[11px] font-mono uppercase tracking-wider text-[#736E65] mb-3 pb-2 border-b border-[#E5E1D8]",
										children: [
											"Live Public /terms Preview · v",
											settingsForm.termsVersion || 1,
											".0"
										]
									}), /* @__PURE__ */ jsx(MarkdownRenderer, { content: settingsForm.termsContent })]
								})]
							})]
						}),
						/* @__PURE__ */ jsx("div", {
							className: "flex justify-end pt-2 border-t border-[#ECE8DF]",
							children: /* @__PURE__ */ jsx("button", {
								type: "submit",
								disabled: savingAll,
								className: "px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer",
								children: savingAll ? "Saving All..." : "Save All Changes"
							})
						})
					]
				})
			})
		]
	});
};
// src/components/AuthorsPage.tsx
function buildAuthorProfiles(books) {
	const bySlug = /* @__PURE__ */ new Map();
	for (const book of books) {
		const rawName = book.author?.trim() || "h1 Editorial";
		const slug = slugifyAuthorName(rawName);
		const meta = AUTHOR_BIOS[rawName];
		const existing = bySlug.get(slug);
		if (existing) {
			existing.books.push(book);
			continue;
		}
		bySlug.set(slug, {
			slug,
			name: rawName,
			discipline: meta?.discipline || `${book.category} Author`,
			location: meta?.location || "London & Zurich",
			bio: meta?.bio || `${rawName} publishes literary monographs and archival editions with h1 Publishing, contributing enduring scholarship and visual craft to the ${book.category} list.`,
			quote: meta?.quote,
			books: [book]
		});
	}
	return Array.from(bySlug.values()).sort((a, b) => a.name.localeCompare(b.name, void 0, { sensitivity: "base" }));
}
var AuthorsPage = ({ books, selectedAuthorSlug, storefrontSettings, onSelectAuthor, onBackToAuthors, onSelectBook, onNavigate }) => {
	const authors = useMemo(() => buildAuthorProfiles(books), [books]);
	const activeAuthor = useMemo(() => {
		if (!selectedAuthorSlug) return null;
		const target = selectedAuthorSlug.toLowerCase();
		return authors.find((a) => a.slug === target) ?? null;
	}, [authors, selectedAuthorSlug]);
	const contactEmail = sanitizeContactEmail(storefrontSettings?.contactEmail) || "press@h1publishing.com";
	if (activeAuthor) return /* @__PURE__ */ jsxs("main", {
		className: "max-w-[1200px] mx-auto px-4 sm:px-8 py-8 sm:py-14 space-y-12",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "border-b border-[#E5E1D8] pb-4 flex items-center justify-between gap-4",
				children: [/* @__PURE__ */ jsxs("button", {
					type: "button",
					onClick: onBackToAuthors,
					className: "inline-flex items-center gap-2 text-sm font-medium text-[#5A5751] hover:text-[#161615] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xs",
					children: [/* @__PURE__ */ jsx(ArrowLeft, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: "Back to Contact & Authors" })]
				}), /* @__PURE__ */ jsxs("a", {
					href: `mailto:${contactEmail}`,
					className: "inline-flex items-center gap-1.5 text-xs font-medium text-[#5A5751] hover:text-[#161615] transition-colors",
					children: [/* @__PURE__ */ jsx(Mail, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: contactEmail })]
				})]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "lg:col-span-7 space-y-6",
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: "space-y-3",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "flex flex-wrap items-center gap-x-3 gap-y-1 text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium",
								children: [
									/* @__PURE__ */ jsx("span", { children: activeAuthor.discipline }),
									/* @__PURE__ */ jsx("span", {
										"aria-hidden": "true",
										children: "·"
									}),
									/* @__PURE__ */ jsxs("span", {
										className: "inline-flex items-center gap-1",
										children: [/* @__PURE__ */ jsx(MapPin, { className: "w-3.5 h-3.5" }), activeAuthor.location]
									})
								]
							}), /* @__PURE__ */ jsx("h1", {
								className: "font-serif text-4xl sm:text-5xl font-semibold text-[#161615] leading-[1.06] tracking-tight",
								children: activeAuthor.name
							})]
						}),
						/* @__PURE__ */ jsx("p", {
							className: "text-base sm:text-lg leading-relaxed text-[#3E3B36] first-letter:text-5xl first-letter:font-serif first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-none first-letter:text-[#161615]",
							children: activeAuthor.bio
						}),
						activeAuthor.quote && /* @__PURE__ */ jsxs("blockquote", {
							className: "py-6 border-y border-[#E5E1D8] font-serif italic text-xl sm:text-2xl text-[#292724] leading-snug",
							children: [
								"“",
								activeAuthor.quote,
								"”"
							]
						})
					]
				}), /* @__PURE__ */ jsx("div", {
					className: "lg:col-span-5",
					children: activeAuthor.books[0] && /* @__PURE__ */ jsxs("a", {
						href: `/books/${getBookSlug(activeAuthor.books[0])}`,
						onClick: (e) => onSelectBook(activeAuthor.books[0], e),
						className: "block w-full text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xl",
						children: [/* @__PURE__ */ jsx("div", {
							className: "aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] mb-3 transition-transform duration-300 group-hover:-translate-y-0.5",
							children: /* @__PURE__ */ jsx(BookImage, {
								src: activeAuthor.books[0].images[0] || "",
								alt: activeAuthor.books[0].title,
								className: "w-full h-full object-cover"
							})
						}), /* @__PURE__ */ jsxs("p", {
							className: "text-xs font-serif italic text-[#6B665D]",
							children: [
								"Featured Cover — ",
								activeAuthor.books[0].title,
								" (",
								activeAuthor.books[0].publicationYear || 2026,
								")"
							]
						})]
					})
				})]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "pt-10 border-t border-[#E5E1D8] space-y-6",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ jsx("p", {
						className: "text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium",
						children: "Bibliography"
					}), /* @__PURE__ */ jsxs("h2", {
						className: "font-serif text-2xl sm:text-3xl font-semibold text-[#161615]",
						children: ["Publications by ", activeAuthor.name]
					})]
				}), /* @__PURE__ */ jsx("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8",
					children: activeAuthor.books.map((book) => /* @__PURE__ */ jsx("article", {
						className: "group",
						children: /* @__PURE__ */ jsxs("a", {
							href: `/books/${getBookSlug(book)}`,
							onClick: (e) => onSelectBook(book, e),
							className: "w-full text-left flex flex-col justify-between h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xl",
							children: [/* @__PURE__ */ jsxs("div", { children: [
								/* @__PURE__ */ jsx("div", {
									className: "aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] mb-3.5 transition-transform duration-200 group-hover:-translate-y-0.5",
									children: /* @__PURE__ */ jsx(BookImage, {
										src: book.images[0] || "",
										alt: book.title,
										className: "w-full h-full object-cover"
									})
								}),
								/* @__PURE__ */ jsxs("p", {
									className: "text-xs text-[#6B665D] mb-1",
									children: [
										book.category,
										" · ",
										book.publicationYear || 2026
									]
								}),
								/* @__PURE__ */ jsx("h3", {
									className: "font-serif text-xl font-semibold text-[#161615] group-hover:text-[#7A3222] transition-colors mb-2",
									children: book.title
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-xs sm:text-sm text-[#5A5751] line-clamp-2 leading-relaxed",
									children: /* @__PURE__ */ jsx(InlineMarkdown, {
										text: stripBlockPrefixes(book.description),
										allowLinks: false
									})
								})
							] }), /* @__PURE__ */ jsxs("div", {
								className: "pt-3 mt-3 border-t border-[#ECE8DF] flex items-center justify-between text-xs font-medium text-[#161615]",
								children: [/* @__PURE__ */ jsx("span", { children: book.publisher || "h1 Publishing" }), /* @__PURE__ */ jsxs("span", {
									className: "inline-flex items-center gap-1 group-hover:text-[#7A3222]",
									children: [/* @__PURE__ */ jsx("span", { children: "Open Edition" }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-3.5 h-3.5" })]
								})]
							})]
						})
					}, book.id))
				})]
			})
		]
	});
	return /* @__PURE__ */ jsxs("main", {
		className: "max-w-[1280px] mx-auto px-4 sm:px-8 py-8 sm:py-14 space-y-12 sm:space-y-14",
		children: [/* @__PURE__ */ jsxs("section", {
			className: "border-b border-[#E5E1D8] pb-10 space-y-8",
			children: [/* @__PURE__ */ jsxs("div", {
				className: "flex flex-col lg:flex-row lg:items-end justify-between gap-6",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "space-y-2.5 max-w-2xl",
					children: [
						/* @__PURE__ */ jsx("p", {
							className: "text-xs font-mono text-[#736E65]",
							children: "h1publishing.com/contact"
						}),
						/* @__PURE__ */ jsx("h1", {
							className: "font-serif text-3xl sm:text-5xl font-semibold text-[#161615] tracking-tight",
							children: "Contact & Authors"
						}),
						/* @__PURE__ */ jsx("p", {
							className: "text-sm sm:text-base text-[#5A5751] leading-relaxed",
							children: "Reach the editorial desk at h1 Publishing for press, rights, or contributor correspondence, and explore the writers, architects, and naturalists shaping our catalogue."
						})
					]
				}), onNavigate && /* @__PURE__ */ jsxs("button", {
					type: "button",
					onClick: () => onNavigate("about"),
					className: "inline-flex items-center gap-2 px-4 h-10 text-xs sm:text-sm font-medium border border-[#D8D3C8] bg-white hover:border-[#161615] text-[#161615] rounded-lg transition-colors self-start lg:self-end whitespace-nowrap cursor-pointer",
					children: [/* @__PURE__ */ jsx("span", { children: "About h1 Publishing" }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-3.5 h-3.5" })]
				})]
			}), /* @__PURE__ */ jsxs("div", {
				className: "grid grid-cols-1 md:grid-cols-3 gap-5",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-6 space-y-2",
						children: [
							/* @__PURE__ */ jsx("p", {
								className: "text-xs uppercase tracking-[0.12em] text-[#736E65] font-medium",
								children: "Editorial & Rights Desk"
							}),
							/* @__PURE__ */ jsx("p", {
								className: "text-sm text-[#5A5751] leading-relaxed",
								children: "For review copies, translation rights, and manuscript inquiries:"
							}),
							/* @__PURE__ */ jsxs("a", {
								href: `mailto:${contactEmail}`,
								className: "inline-flex items-center gap-2 pt-1 text-sm font-medium text-[#161615] hover:text-[#B83B28] transition-colors break-all",
								children: [/* @__PURE__ */ jsx(Mail, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ jsx("span", { children: contactEmail })]
							})
						]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-6 space-y-2",
						children: [/* @__PURE__ */ jsx("p", {
							className: "text-xs uppercase tracking-[0.12em] text-[#736E65] font-medium",
							children: "Contributor Liaison"
						}), /* @__PURE__ */ jsx("p", {
							className: "text-sm text-[#5A5751] leading-relaxed",
							children: "Direct author speaking requests and exhibition monograph commissions through the h1 Publishing press office."
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-6 space-y-2.5",
						children: [/* @__PURE__ */ jsx("p", {
							className: "text-xs uppercase tracking-[0.12em] text-[#736E65] font-medium",
							children: "Dispatches & Channels"
						}), /* @__PURE__ */ jsx("div", {
							className: "pt-1",
							children: /* @__PURE__ */ jsx(SocialLinksRow, {
								settings: storefrontSettings,
								className: "flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-[#45423D]",
								emptyFallback: /* @__PURE__ */ jsx("span", {
									className: "text-xs text-[#736E65]",
									children: "h1publishing.com"
								})
							})
						})]
					})
				]
			})]
		}), /* @__PURE__ */ jsxs("section", {
			id: "authors",
			className: "space-y-6 sm:space-y-8 scroll-mt-24",
			children: [/* @__PURE__ */ jsxs("div", {
				className: "space-y-1.5 max-w-3xl",
				children: [
					/* @__PURE__ */ jsxs("p", {
						className: "text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium",
						children: [
							"Authors & Contributors (",
							authors.length,
							")"
						]
					}),
					/* @__PURE__ */ jsx("h2", {
						className: "font-serif text-2xl sm:text-4xl font-semibold text-[#161615] tracking-tight",
						children: "Writers, Draughtsmen & Naturalists"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-sm text-[#5A5751] leading-relaxed",
						children: "Meet the historians, typographers, botanists, and novelists published by h1 Publishing."
					})
				]
			}), authors.length === 0 ? /* @__PURE__ */ jsxs("div", {
				className: "py-16 text-center space-y-2 border border-[#E5E1D8] bg-white rounded-xl",
				children: [/* @__PURE__ */ jsx(BookOpen, {
					className: "w-6 h-6 text-[#8A8479] mx-auto",
					strokeWidth: 1.5
				}), /* @__PURE__ */ jsx("p", {
					className: "text-sm text-[#6B665D]",
					children: "No published authors listed yet."
				})]
			}) : /* @__PURE__ */ jsx("div", {
				className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8",
				children: authors.map((author) => {
					const leadBook = author.books[0];
					return /* @__PURE__ */ jsx("article", {
						className: "bg-white border border-[#E5E1D8] rounded-xl overflow-hidden flex flex-col justify-between group hover:border-[#C5BFB3] transition-colors",
						children: /* @__PURE__ */ jsxs("button", {
							type: "button",
							onClick: () => onSelectAuthor(author.name),
							className: "text-left flex-1 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615]",
							children: [/* @__PURE__ */ jsxs("div", { children: [leadBook && /* @__PURE__ */ jsx("div", {
								className: "aspect-[16/9] w-full overflow-hidden bg-[#EFECE5] border-b border-[#E5E1D8]",
								children: /* @__PURE__ */ jsx(BookImage, {
									src: leadBook.images[0] || "",
									alt: `${author.name} — ${leadBook.title}`,
									className: "w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
								})
							}), /* @__PURE__ */ jsxs("div", {
								className: "p-5 sm:p-6 space-y-2.5",
								children: [
									/* @__PURE__ */ jsxs("p", {
										className: "text-xs text-[#736E65]",
										children: [
											author.discipline,
											" · ",
											author.location
										]
									}),
									/* @__PURE__ */ jsx("h3", {
										className: "font-serif text-2xl font-semibold text-[#161615] group-hover:text-[#7A3222] transition-colors",
										children: author.name
									}),
									/* @__PURE__ */ jsx("p", {
										className: "text-sm text-[#5A5751] line-clamp-3 leading-relaxed",
										children: author.bio
									})
								]
							})] }), /* @__PURE__ */ jsxs("div", {
								className: "px-5 sm:px-6 py-4 border-t border-[#ECE8DF] flex items-center justify-between text-xs font-medium text-[#161615]",
								children: [/* @__PURE__ */ jsxs("span", {
									className: "text-[#6B665D] tabular-nums",
									children: [
										author.books.length,
										" ",
										author.books.length === 1 ? "Publication" : "Publications"
									]
								}), /* @__PURE__ */ jsxs("span", {
									className: "inline-flex items-center gap-1.5 group-hover:text-[#7A3222]",
									children: [/* @__PURE__ */ jsx("span", { children: "Meet the Author" }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-3.5 h-3.5" })]
								})]
							})]
						})
					}, author.slug);
				})
			})]
		})]
	});
};
// src/utils/buyingLinks.ts
function sanitizeRetailerUrl(raw) {
	return sanitizeExternalHttpUrl(raw, 600);
}
function resolveBookBuyLinks(book, settings) {
	const links = [];
	const seenUrls = /* @__PURE__ */ new Set();
	const pushUnique = (label, rawUrl) => {
		const cleanUrl = sanitizeRetailerUrl(rawUrl);
		if (!cleanUrl || seenUrls.has(cleanUrl)) return;
		seenUrls.add(cleanUrl);
		links.push({
			label: label.trim() || "Buy Book",
			url: cleanUrl
		});
	};
	const primaryLabel = settings?.amazonLabel?.trim() || "Buy on Amazon";
	if (book.amazonUrl?.trim()) pushUnique(primaryLabel, book.amazonUrl);
	const secondaryLabel = settings?.secondaryLabel?.trim() || "Buy on Bookshop.org";
	if (book.secondaryUrl?.trim()) pushUnique(secondaryLabel, book.secondaryUrl);
	if (Array.isArray(book.buyLinks)) for (const item of book.buyLinks) {
		if (!item || !item.url) continue;
		pushUnique(item.label || "Buy Book", item.url);
	}
	return links;
}
// src/utils/coverTheme.ts
var DEFAULT_PALETTE = {
	glassBg: "rgba(22, 22, 21, 0.46)",
	glassHoverBg: "rgba(22, 22, 21, 0.68)",
	glassBorder: "rgba(250, 248, 244, 0.28)",
	accentFill: "rgba(250, 248, 244, 0.90)",
	accentHoverFill: "rgba(255, 255, 255, 1)",
	accentBorder: "rgba(255, 255, 255, 0.45)",
	accentText: "#161615",
	scrimTint: "rgba(18, 17, 15, 0.78)"
};
var PALETTE_PRESETS = {
	architecture: {
		glassBg: "rgba(26, 30, 28, 0.48)",
		glassHoverBg: "rgba(26, 30, 28, 0.70)",
		glassBorder: "rgba(232, 227, 217, 0.30)",
		accentFill: "rgba(236, 231, 221, 0.90)",
		accentHoverFill: "rgba(248, 245, 238, 1)",
		accentBorder: "rgba(248, 245, 238, 0.50)",
		accentText: "#191C1A",
		scrimTint: "rgba(20, 23, 21, 0.80)"
	},
	botanical: {
		glassBg: "rgba(19, 39, 30, 0.50)",
		glassHoverBg: "rgba(19, 39, 30, 0.74)",
		glassBorder: "rgba(218, 172, 126, 0.36)",
		accentFill: "rgba(218, 172, 126, 0.90)",
		accentHoverFill: "rgba(230, 188, 145, 1)",
		accentBorder: "rgba(235, 200, 165, 0.55)",
		accentText: "#16241C",
		scrimTint: "rgba(14, 28, 21, 0.80)"
	},
	typography: {
		glassBg: "rgba(20, 38, 62, 0.50)",
		glassHoverBg: "rgba(20, 38, 62, 0.72)",
		glassBorder: "rgba(233, 227, 213, 0.32)",
		accentFill: "rgba(241, 235, 223, 0.92)",
		accentHoverFill: "rgba(255, 252, 246, 1)",
		accentBorder: "rgba(255, 255, 255, 0.50)",
		accentText: "#13243B",
		scrimTint: "rgba(14, 26, 44, 0.82)"
	},
	coastal: {
		glassBg: "rgba(34, 48, 60, 0.50)",
		glassHoverBg: "rgba(34, 48, 60, 0.72)",
		glassBorder: "rgba(225, 219, 208, 0.32)",
		accentFill: "rgba(239, 233, 222, 0.90)",
		accentHoverFill: "rgba(252, 248, 240, 1)",
		accentBorder: "rgba(255, 255, 255, 0.50)",
		accentText: "#1E2C38",
		scrimTint: "rgba(20, 30, 38, 0.80)"
	},
	essays: {
		glassBg: "rgba(54, 40, 31, 0.50)",
		glassHoverBg: "rgba(54, 40, 31, 0.74)",
		glassBorder: "rgba(236, 222, 202, 0.32)",
		accentFill: "rgba(244, 236, 224, 0.90)",
		accentHoverFill: "rgba(255, 250, 244, 1)",
		accentBorder: "rgba(255, 255, 255, 0.50)",
		accentText: "#2A1E17",
		scrimTint: "rgba(34, 24, 18, 0.80)"
	},
	nocturne: {
		glassBg: "rgba(18, 24, 42, 0.52)",
		glassHoverBg: "rgba(18, 24, 42, 0.76)",
		glassBorder: "rgba(210, 220, 240, 0.30)",
		accentFill: "rgba(232, 238, 248, 0.90)",
		accentHoverFill: "rgba(248, 250, 255, 1)",
		accentBorder: "rgba(255, 255, 255, 0.50)",
		accentText: "#12182A",
		scrimTint: "rgba(11, 16, 30, 0.82)"
	}
};
function getBookCoverPalette(book) {
	const cover = (book.images[0] || "").toLowerCase();
	const cat = book.category.toLowerCase();
	if (cover.includes("botanical") || cover.includes("alpine") || cat.includes("botanical")) return PALETTE_PRESETS.botanical;
	if (cover.includes("typography") || cover.includes("grid")) return PALETTE_PRESETS.typography;
	if (cover.includes("winter_observatory") || book.title.toLowerCase().includes("observatory")) return PALETTE_PRESETS.nocturne;
	if (cover.includes("coastal") || cover.includes("tidal") || cat.includes("fiction")) return PALETTE_PRESETS.coastal;
	if (cover.includes("letters_craft") || cover.includes("literary_essays") || cat.includes("essay")) return PALETTE_PRESETS.essays;
	if (cat.includes("architecture") || cat.includes("design")) return PALETTE_PRESETS.architecture;
	return DEFAULT_PALETTE;
}
/**
* Samples an average rich shadow/accent color from a same-origin image element so
* newly uploaded book covers automatically derive harmonizing glass tints.
*/
function extractPaletteFromImageElement(img) {
	try {
		const canvas = document.createElement("canvas");
		canvas.width = 16;
		canvas.height = 16;
		const ctx = canvas.getContext("2d");
		if (!ctx) return null;
		ctx.drawImage(img, 0, 0, 16, 16);
		const { data } = ctx.getImageData(0, 0, 16, 16);
		let rSum = 0;
		let gSum = 0;
		let bSum = 0;
		let count = 0;
		for (let i = 0; i < data.length; i += 4) {
			rSum += data[i];
			gSum += data[i + 1];
			bSum += data[i + 2];
			count += 1;
		}
		if (count === 0) return null;
		const r = Math.max(14, Math.min(72, Math.round(rSum / count * .42)));
		const g = Math.max(14, Math.min(72, Math.round(gSum / count * .42)));
		const b = Math.max(14, Math.min(72, Math.round(bSum / count * .42)));
		const lr = Math.min(252, Math.round(224 + rSum / count * .11));
		const lg = Math.min(250, Math.round(220 + gSum / count * .11));
		const lb = Math.min(246, Math.round(212 + bSum / count * .11));
		return {
			glassBg: `rgba(${r}, ${g}, ${b}, 0.52)`,
			glassHoverBg: `rgba(${r}, ${g}, ${b}, 0.74)`,
			glassBorder: `rgba(${lr}, ${lg}, ${lb}, 0.34)`,
			accentFill: `rgba(${lr}, ${lg}, ${lb}, 0.92)`,
			accentHoverFill: "#FFFFFF",
			accentBorder: "rgba(255, 255, 255, 0.50)",
			accentText: `rgb(${Math.max(14, r - 4)}, ${Math.max(14, g - 4)}, ${Math.max(14, b - 4)})`,
			scrimTint: `rgba(${Math.max(10, r - 6)}, ${Math.max(10, g - 6)}, ${Math.max(10, b - 6)}, 0.80)`
		};
	} catch {
		return null;
	}
}
// src/components/BookCoverHero.tsx
function parsePlateColor(uri) {
	if (!uri.startsWith("plate://")) return "#1E2421";
	const rawHex = (uri.replace("plate://", "").split("/")[3] || "1E2421").replace(/[^0-9a-fA-F]/g, "");
	return `#${rawHex.length === 6 ? rawHex : "1E2421"}`;
}
var BookCoverHero = ({ book, storefrontSettings, showcaseBooks, activeShowcaseIndex = 0, onSelectShowcaseIndex, primaryActionMode = "default", variant = "full", onExploreBook, onMeetAuthor, onMorePublications }) => {
	const isCarouselCard = variant === "carousel";
	const [parallaxOffset, setParallaxOffset] = useState(0);
	const [dynamicPalette, setDynamicPalette] = useState(null);
	const [bgError, setBgError] = useState(false);
	const [pageImgError, setPageImgError] = useState(false);
	const [coverImgError, setCoverImgError] = useState(false);
	const [editionModalOpen, setEditionModalOpen] = useState(false);
	const [buyModalOpen, setBuyModalOpen] = useState(false);
	const [isShowcasePaused, setIsShowcasePaused] = useState(false);
	const touchStartX = useRef(null);
	const touchStartY = useRef(null);
	const heroBgSrc = sanitizeImageUrl(book.heroBackgroundImage?.trim() || book.images[0] || "");
	const rawHeroPageSrc = sanitizeImageUrl(book.heroPageImage?.trim() || "");
	const rawHeroCoverSrc = sanitizeImageUrl(book.heroCoverImage?.trim() || "");
	const heroPageSrc = !isCarouselCard && !pageImgError && !rawHeroPageSrc.startsWith("plate://") ? rawHeroPageSrc : "";
	const heroCoverSrc = !coverImgError && !rawHeroCoverSrc.startsWith("plate://") ? rawHeroCoverSrc : "";
	const hasForegroundShowcase = Boolean(heroPageSrc || heroCoverSrc);
	const isPlateCover = !heroBgSrc || heroBgSrc.startsWith("plate://") || bgError;
	const fallbackPalette = useMemo(() => getBookCoverPalette(book), [book]);
	const palette = dynamicPalette ?? fallbackPalette;
	useEffect(() => {
		setDynamicPalette(null);
		setBgError(false);
		setPageImgError(false);
		setCoverImgError(false);
		setEditionModalOpen(false);
		setBuyModalOpen(false);
	}, [
		book.id,
		heroBgSrc,
		book.heroPageImage,
		book.heroCoverImage
	]);
	useEffect(() => {
		if (!editionModalOpen && !buyModalOpen) return;
		const handleKey = (e) => {
			if (e.key === "Escape") {
				setEditionModalOpen(false);
				setBuyModalOpen(false);
			}
		};
		window.addEventListener("keydown", handleKey);
		return () => window.removeEventListener("keydown", handleKey);
	}, [editionModalOpen, buyModalOpen]);
	useEffect(() => {
		if (typeof window === "undefined" || isCarouselCard) {
			setParallaxOffset(0);
			return;
		}
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		let rafId = 0;
		const handleScroll = () => {
			cancelAnimationFrame(rafId);
			rafId = window.requestAnimationFrame(() => {
				const clamped = Math.min(window.scrollY, window.innerHeight);
				setParallaxOffset(clamped * .16);
			});
		};
		window.addEventListener("scroll", handleScroll, { passive: true });
		return () => {
			cancelAnimationFrame(rafId);
			window.removeEventListener("scroll", handleScroll);
		};
	}, [isCarouselCard]);
	const totalShowcase = showcaseBooks?.length ?? 0;
	const hasMultipleShowcase = Boolean(showcaseBooks && totalShowcase > 1 && onSelectShowcaseIndex);
	const goPrev = () => {
		if (!hasMultipleShowcase || !onSelectShowcaseIndex) return;
		onSelectShowcaseIndex((activeShowcaseIndex - 1 + totalShowcase) % totalShowcase);
	};
	const goNext = () => {
		if (!hasMultipleShowcase || !onSelectShowcaseIndex) return;
		onSelectShowcaseIndex((activeShowcaseIndex + 1) % totalShowcase);
	};
	useEffect(() => {
		if (!hasMultipleShowcase || !onSelectShowcaseIndex || isShowcasePaused || editionModalOpen || buyModalOpen) return;
		if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const timer = window.setInterval(() => {
			onSelectShowcaseIndex((activeShowcaseIndex + 1) % totalShowcase);
		}, 7e3);
		return () => window.clearInterval(timer);
	}, [
		hasMultipleShowcase,
		onSelectShowcaseIndex,
		isShowcasePaused,
		editionModalOpen,
		buyModalOpen,
		activeShowcaseIndex,
		totalShowcase
	]);
	const handleTouchStart = (e) => {
		if (!hasMultipleShowcase || e.touches.length !== 1) return;
		touchStartX.current = e.touches[0].clientX;
		touchStartY.current = e.touches[0].clientY;
	};
	const handleTouchEnd = (e) => {
		if (!hasMultipleShowcase || touchStartX.current === null || touchStartY.current === null) return;
		const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
		const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
		const dx = endX - touchStartX.current;
		const dy = endY - touchStartY.current;
		if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
			if (dx < 0) goNext();
			else goPrev();
		}
		touchStartX.current = null;
		touchStartY.current = null;
	};
	const pubYear = book.publicationYear || 2026;
	const publisherName = book.publisher?.trim() || "h1 Publishing";
	const authorName = book.author?.trim() || "h1 Publishing Editorial";
	const plateBgColor = parsePlateColor(heroBgSrc);
	const heroStyle = storefrontSettings?.heroStyle === "modal" ? "modal" : "editorial";
	const resolvedScrim = book.heroScrim && book.heroScrim !== "default" ? book.heroScrim : storefrontSettings?.heroScrim || "balanced";
	const heroExploreLabel = storefrontSettings?.heroExploreLabel?.trim() || "Explore the Book";
	const heroExploreAction = storefrontSettings?.heroExploreAction === "modal" ? "modal" : "scroll";
	const heroShowAuthorBtn = storefrontSettings?.heroShowAuthorBtn !== false;
	const heroAuthorBtnLabel = storefrontSettings?.heroAuthorBtnLabel?.trim() || "Meet the Author";
	const heroShowMoreBtn = storefrontSettings?.heroShowMoreBtn !== false;
	const rawMoreLabel = storefrontSettings?.heroMoreBtnLabel?.trim() || "";
	const heroBuyBtnLabel = !rawMoreLabel || rawMoreLabel === "More Publications" ? "Buy Book" : rawMoreLabel;
	const heroShowMeta = storefrontSettings?.heroShowMeta !== false;
	const heroShowDescription = storefrontSettings?.heroShowDescription !== false;
	const customEyebrow = book.heroEyebrow?.trim();
	const heroTagline = book.heroTagline?.trim() || "";
	const displayHeroText = book.heroSubtitle?.trim() || "";
	const buyLinks = useMemo(() => resolveBookBuyLinks(book, storefrontSettings), [book, storefrontSettings]);
	const scrimBottomGradient = hasForegroundShowcase ? resolvedScrim === "light" ? "linear-gradient(to top, rgba(14,12,10,0.28) 0%, transparent 38%)" : resolvedScrim === "deep" ? "linear-gradient(to top, rgba(10,10,9,0.68) 0%, rgba(10,10,9,0.28) 38%, rgba(10,10,9,0.14) 100%)" : "linear-gradient(to top, rgba(14,12,10,0.42) 0%, rgba(14,12,10,0.08) 28%, transparent 55%)" : resolvedScrim === "light" ? `linear-gradient(to top, ${palette.scrimTint} 4%, rgba(15,14,13,0.28) 42%, rgba(15,14,13,0.06) 100%)` : resolvedScrim === "deep" ? `linear-gradient(to top, rgba(10,10,9,0.92) 12%, ${palette.scrimTint} 56%, rgba(10,10,9,0.34) 100%)` : `linear-gradient(to top, ${palette.scrimTint} 8%, rgba(15,14,13,0.48) 46%, rgba(15,14,13,0.12) 100%)`;
	const scrimSideGradient = hasForegroundShowcase ? resolvedScrim === "light" ? "linear-gradient(to right, rgba(14,12,10,0.48) 0%, rgba(14,12,10,0.20) 38%, transparent 65%)" : resolvedScrim === "deep" ? "linear-gradient(to right, rgba(12,11,10,0.86) 0%, rgba(12,11,10,0.50) 44%, transparent 72%)" : "linear-gradient(to right, rgba(14,12,10,0.72) 0%, rgba(14,12,10,0.36) 40%, transparent 68%)" : resolvedScrim === "light" ? "linear-gradient(to right, rgba(14,13,12,0.45) 0%, rgba(14,13,12,0.18) 44%, transparent 78%)" : resolvedScrim === "deep" ? "linear-gradient(to right, rgba(12,11,10,0.86) 0%, rgba(12,11,10,0.48) 54%, transparent 88%)" : "linear-gradient(to right, rgba(14,13,12,0.72) 0%, rgba(14,13,12,0.34) 48%, transparent 82%)";
	const handlePrimaryExplore = () => {
		if (primaryActionMode === "open-book") {
			onExploreBook(book);
			return;
		}
		if (heroExploreAction === "modal") setEditionModalOpen(true);
		else onExploreBook(book);
	};
	const handleHeroKeyDown = (e) => {
		if (!hasMultipleShowcase) return;
		if (e.key === "ArrowLeft") {
			e.preventDefault();
			goPrev();
		} else if (e.key === "ArrowRight") {
			e.preventDefault();
			goNext();
		}
	};
	return /* @__PURE__ */ jsxs("section", {
		"aria-label": `${book.title} — Featured Book Hero`,
		onMouseEnter: () => setIsShowcasePaused(true),
		onMouseLeave: () => setIsShowcasePaused(false),
		onKeyDown: handleHeroKeyDown,
		onTouchStart: handleTouchStart,
		onTouchEnd: handleTouchEnd,
		className: `relative w-full ${isCarouselCard ? "min-h-[420px] sm:min-h-0 sm:aspect-[16/8] lg:aspect-[16/7] rounded-xl" : "min-h-[100svh]"} flex flex-col ${heroStyle === "modal" ? "justify-center" : "justify-end"} overflow-hidden bg-[#121211] text-[#FAF8F4] select-none touch-pan-y`,
		children: [
			/* @__PURE__ */ jsx("div", {
				"aria-hidden": "true",
				className: "absolute inset-0 pointer-events-none overflow-hidden",
				style: isCarouselCard ? void 0 : {
					transform: `translate3d(0, ${parallaxOffset.toFixed(1)}px, 0) scale(1.06)`,
					willChange: "transform"
				},
				children: !isPlateCover ? /* @__PURE__ */ jsx("img", {
					src: heroBgSrc,
					alt: `${book.title} hero background`,
					referrerPolicy: "no-referrer",
					onError: () => setBgError(true),
					onLoad: (e) => {
						const extracted = extractPaletteFromImageElement(e.currentTarget);
						if (extracted) setDynamicPalette(extracted);
					},
					className: "w-full h-full object-cover object-center transition-opacity duration-700"
				}, heroBgSrc) : /* @__PURE__ */ jsx("div", {
					className: "w-full h-full relative",
					style: {
						backgroundColor: plateBgColor,
						backgroundImage: "radial-gradient(circle at 72% 34%, rgba(255,255,255,0.12) 0%, transparent 52%), repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 4px)"
					},
					children: /* @__PURE__ */ jsxs("svg", {
						viewBox: "0 0 1200 800",
						preserveAspectRatio: "xMidYMid slice",
						className: "w-full h-full opacity-20 text-[#FAF8F4]",
						fill: "none",
						stroke: "currentColor",
						strokeWidth: "0.8",
						children: [
							/* @__PURE__ */ jsx("line", {
								x1: "120",
								y1: "0",
								x2: "120",
								y2: "800"
							}),
							/* @__PURE__ */ jsx("line", {
								x1: "820",
								y1: "0",
								x2: "820",
								y2: "800"
							}),
							/* @__PURE__ */ jsx("line", {
								x1: "0",
								y1: "220",
								x2: "1200",
								y2: "220"
							}),
							/* @__PURE__ */ jsx("circle", {
								cx: "820",
								cy: "360",
								r: "210"
							}),
							/* @__PURE__ */ jsx("circle", {
								cx: "820",
								cy: "360",
								r: "130"
							})
						]
					})
				})
			}),
			!hasForegroundShowcase && /* @__PURE__ */ jsx("div", {
				"aria-hidden": "true",
				className: "hero-ambient-drift absolute inset-0 pointer-events-none",
				style: { background: `radial-gradient(ellipse at 78% 28%, transparent 25%, ${palette.scrimTint} 95%)` }
			}),
			!isCarouselCard && /* @__PURE__ */ jsx("div", {
				"aria-hidden": "true",
				className: "absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 via-black/25 to-transparent pointer-events-none"
			}),
			/* @__PURE__ */ jsx("div", {
				"aria-hidden": "true",
				className: "absolute inset-0 pointer-events-none",
				style: { background: scrimBottomGradient }
			}),
			/* @__PURE__ */ jsx("div", {
				"aria-hidden": "true",
				className: "absolute inset-0 pointer-events-none hidden lg:block",
				style: { background: scrimSideGradient }
			}),
			/* @__PURE__ */ jsx("div", {
				className: `relative z-10 w-full ${isCarouselCard ? "h-full flex flex-col justify-end px-5 py-6 sm:px-9 sm:py-8 lg:px-12 lg:py-10" : `max-w-[1400px] mx-auto px-4 sm:px-8 pt-24 sm:pt-28 ${hasForegroundShowcase ? "pb-6 sm:pb-10 lg:pb-12" : heroStyle === "modal" ? "pb-12 sm:pb-16" : "pb-10 sm:pb-14 lg:pb-16"}`}`,
				children: /* @__PURE__ */ jsxs("div", {
					className: hasForegroundShowcase ? `grid grid-cols-1 lg:grid-cols-12 items-end ${isCarouselCard ? "gap-5 lg:gap-6" : "gap-8 lg:gap-5"}` : `flex flex-col lg:flex-row ${heroStyle === "modal" ? "lg:items-center" : "lg:items-end"} justify-between ${isCarouselCard ? "gap-5 lg:gap-8" : "gap-8 lg:gap-12"}`,
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: `${hasForegroundShowcase ? isCarouselCard ? "lg:col-span-6" : "lg:col-span-5 lg:pb-4" : "max-w-3xl"} ${isCarouselCard ? "space-y-3 sm:space-y-3.5" : "space-y-5 sm:space-y-6"} select-text ${heroStyle === "modal" ? isCarouselCard ? "p-4 sm:p-6 rounded-xl border border-white/20 bg-black/45 backdrop-blur-xl shadow-2xl" : "p-6 sm:p-8 lg:p-9 rounded-2xl border border-white/20 bg-black/45 backdrop-blur-xl shadow-2xl" : ""}`,
							children: [
								(customEyebrow || heroShowMeta) && /* @__PURE__ */ jsxs("div", {
									className: "hero-fade-in space-y-1",
									children: [customEyebrow && /* @__PURE__ */ jsx("p", {
										className: "text-[11px] sm:text-xs uppercase tracking-[0.2em] text-white/85 font-semibold truncate",
										children: customEyebrow
									}), heroShowMeta && /* @__PURE__ */ jsxs("div", {
										className: "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs tracking-[0.14em] uppercase text-[#E5DFD3]/90 font-medium",
										children: [
											/* @__PURE__ */ jsx("span", { children: book.category }),
											/* @__PURE__ */ jsx("span", {
												"aria-hidden": "true",
												className: "opacity-50",
												children: "·"
											}),
											/* @__PURE__ */ jsx("span", {
												className: "tabular-nums",
												children: pubYear
											}),
											/* @__PURE__ */ jsx("span", {
												"aria-hidden": "true",
												className: "opacity-50",
												children: "·"
											}),
											/* @__PURE__ */ jsx("span", { children: publisherName })
										]
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: `hero-fade-in-delay-1 ${isCarouselCard ? "space-y-1.5 sm:space-y-2" : "space-y-2.5 sm:space-y-3"}`,
									children: [
										/* @__PURE__ */ jsx("h1", {
											className: `font-serif font-semibold text-[#FAF8F4] tracking-tight drop-shadow-[0_2px_18px_rgba(0,0,0,0.45)] ${isCarouselCard ? "text-2xl sm:text-4xl lg:text-[2.75rem] leading-[1.08] line-clamp-2" : "text-4xl sm:text-5xl md:text-6xl lg:text-[4.25rem] leading-[1.04]"}`,
											children: book.title
										}),
										/* @__PURE__ */ jsxs("p", {
											className: `font-serif italic text-[#EAE4D8]/95 ${isCarouselCard ? "text-base sm:text-lg" : "text-lg sm:text-2xl"}`,
											children: ["by ", authorName]
										}),
										heroTagline && /* @__PURE__ */ jsx("p", {
											className: `font-medium text-[#FAF8F4]/95 tracking-tight leading-snug max-w-2xl ${isCarouselCard ? "text-sm sm:text-base line-clamp-1" : "text-base sm:text-xl pt-0.5"}`,
											children: heroTagline
										})
									]
								}),
								heroShowDescription && displayHeroText && /* @__PURE__ */ jsx("p", {
									className: `hero-fade-in-delay-2 text-[#EAE5DB]/92 leading-relaxed max-w-2xl ${isCarouselCard ? "text-xs sm:text-sm line-clamp-2" : "text-sm sm:text-base lg:text-lg line-clamp-3 sm:line-clamp-4"}`,
									children: /* @__PURE__ */ jsx(InlineMarkdown, {
										text: displayHeroText,
										tone: "dark"
									})
								}),
								/* @__PURE__ */ jsxs("div", {
									className: `hero-fade-in-delay-3 ${isCarouselCard ? "pt-1 flex flex-wrap items-center gap-2.5" : "pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3"}`,
									children: [
										primaryActionMode === "open-book" ? /* @__PURE__ */ jsxs("a", {
											href: `/books/${getBookSlug(book)}`,
											onClick: (e) => onExploreBook(book, e),
											style: {
												backgroundColor: palette.accentFill,
												color: palette.accentText,
												borderColor: palette.accentBorder
											},
											className: `group ${isCarouselCard ? "min-h-[42px] px-4 py-2 text-xs sm:text-sm" : "min-h-[48px] px-6 py-3 text-sm"} rounded-lg border backdrop-blur-md font-semibold inline-flex items-center justify-center sm:justify-start gap-2 shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`,
											children: [/* @__PURE__ */ jsx("span", { children: heroExploreLabel }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" })]
										}) : /* @__PURE__ */ jsxs("button", {
											type: "button",
											onClick: handlePrimaryExplore,
											style: {
												backgroundColor: palette.accentFill,
												color: palette.accentText,
												borderColor: palette.accentBorder
											},
											className: `group ${isCarouselCard ? "min-h-[42px] px-4 py-2 text-xs sm:text-sm" : "min-h-[48px] px-6 py-3 text-sm"} rounded-lg border backdrop-blur-md font-semibold inline-flex items-center justify-center sm:justify-start gap-2 shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`,
											children: [/* @__PURE__ */ jsx("span", { children: heroExploreLabel }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" })]
										}),
										heroShowAuthorBtn && /* @__PURE__ */ jsxs("button", {
											type: "button",
											onClick: () => onMeetAuthor(book),
											style: {
												backgroundColor: palette.glassBg,
												borderColor: palette.glassBorder
											},
											className: `${isCarouselCard ? "min-h-[42px] px-3.5 py-2 text-xs sm:text-sm" : "min-h-[48px] px-5 py-3 text-sm"} rounded-lg border backdrop-blur-md font-medium text-[#FAF8F4] inline-flex items-center justify-center sm:justify-start gap-2 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/20 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`,
											children: [/* @__PURE__ */ jsx(User, {
												className: "w-4 h-4 opacity-85",
												strokeWidth: 1.75
											}), /* @__PURE__ */ jsx("span", { children: heroAuthorBtnLabel })]
										}),
										heroShowMoreBtn && buyLinks.length > 0 && (buyLinks.length === 1 ? /* @__PURE__ */ jsxs("a", {
											href: buyLinks[0].url,
											target: "_blank",
											rel: "noopener noreferrer",
											className: `${isCarouselCard ? "min-h-[42px] px-3.5 py-2 text-xs sm:text-sm" : "min-h-[48px] px-5 py-3 text-sm"} rounded-lg border border-white/25 bg-black/25 hover:bg-black/45 backdrop-blur-md font-medium text-[#F2EDE3] inline-flex items-center justify-center sm:justify-start gap-2 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`,
											children: [
												/* @__PURE__ */ jsx(ShoppingBag, {
													className: "w-4 h-4 opacity-85",
													strokeWidth: 1.75
												}),
												/* @__PURE__ */ jsx("span", { children: heroBuyBtnLabel }),
												/* @__PURE__ */ jsx(ExternalLink, {
													className: "w-3.5 h-3.5 opacity-75",
													strokeWidth: 1.75
												})
											]
										}) : /* @__PURE__ */ jsxs("button", {
											type: "button",
											onClick: () => setBuyModalOpen(true),
											className: `${isCarouselCard ? "min-h-[42px] px-3.5 py-2 text-xs sm:text-sm" : "min-h-[48px] px-5 py-3 text-sm"} rounded-lg border border-white/25 bg-black/25 hover:bg-black/45 backdrop-blur-md font-medium text-[#F2EDE3] inline-flex items-center justify-center sm:justify-start gap-2 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`,
											children: [/* @__PURE__ */ jsx(ShoppingBag, {
												className: "w-4 h-4 opacity-85",
												strokeWidth: 1.75
											}), /* @__PURE__ */ jsx("span", { children: heroBuyBtnLabel })]
										}))
									]
								})
							]
						}, book.id),
						hasForegroundShowcase && /* @__PURE__ */ jsxs("div", {
							className: `${isCarouselCard ? "lg:col-span-6" : "lg:col-span-7"} flex flex-col items-stretch justify-end gap-3 sm:gap-4`,
							children: [/* @__PURE__ */ jsxs("div", {
								className: "flex items-end justify-center lg:justify-end gap-3 sm:gap-5",
								children: [heroPageSrc && /* @__PURE__ */ jsx("img", {
									src: heroPageSrc,
									alt: `${book.title} open page preview`,
									referrerPolicy: "no-referrer",
									onError: () => setPageImgError(true),
									className: `${isCarouselCard ? heroCoverSrc ? "w-[52%] max-w-[340px] max-h-[175px] sm:max-h-[240px] lg:max-h-[300px]" : "w-[80%] max-w-[380px] max-h-[200px] sm:max-h-[260px] lg:max-h-[320px]" : heroCoverSrc ? "w-[55%] max-w-[520px] max-h-[34vh] sm:max-h-[44vh] lg:max-h-[54vh]" : "w-[90%] max-w-[560px] max-h-[44vh] sm:max-h-[54vh]"} h-auto object-contain object-bottom pointer-events-none select-none`
								}), heroCoverSrc && /* @__PURE__ */ jsx("img", {
									src: heroCoverSrc,
									alt: `${book.title} standing cover`,
									referrerPolicy: "no-referrer",
									onError: () => setCoverImgError(true),
									className: `${isCarouselCard ? "w-[78%] sm:w-auto max-w-[340px] max-h-[250px] sm:max-h-[330px] lg:max-h-[400px]" : heroPageSrc ? "w-[41%] max-w-[360px] max-h-[40vh] sm:max-h-[52vh] lg:max-h-[64vh]" : "w-[74%] max-w-[380px] max-h-[54vh] lg:max-h-[64vh]"} h-auto object-contain object-bottom pointer-events-none select-none`
								})]
							}), hasMultipleShowcase && showcaseBooks && onSelectShowcaseIndex && /* @__PURE__ */ jsxs("div", {
								className: "flex items-center justify-between sm:justify-end gap-4 pt-1 shrink-0",
								children: [/* @__PURE__ */ jsx("div", {
									className: "flex items-center gap-2",
									children: showcaseBooks.map((item, idx) => {
										const isActive = idx === activeShowcaseIndex;
										return /* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => onSelectShowcaseIndex(idx),
											"aria-label": `Feature ${item.title}`,
											className: `h-1.5 rounded-full transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${isActive ? "w-8 bg-white" : "w-2.5 bg-white/40 hover:bg-white/75"}`
										}, item.id);
									})
								}), /* @__PURE__ */ jsxs("div", {
									className: "flex items-center gap-2",
									children: [
										/* @__PURE__ */ jsxs("span", {
											className: "text-xs font-mono tabular-nums text-white/75 mr-1",
											children: [
												String(activeShowcaseIndex + 1).padStart(2, "0"),
												" /",
												" ",
												String(totalShowcase).padStart(2, "0")
											]
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: goPrev,
											"aria-label": "Previous featured book cover",
											className: "w-11 h-11 rounded-full border border-white/25 bg-black/30 hover:bg-black/55 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
											children: /* @__PURE__ */ jsx(ChevronLeft, { className: "w-4 h-4" })
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: goNext,
											"aria-label": "Next featured book cover",
											className: "w-11 h-11 rounded-full border border-white/25 bg-black/30 hover:bg-black/55 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
											children: /* @__PURE__ */ jsx(ChevronRight, { className: "w-4 h-4" })
										})
									]
								})]
							})]
						}),
						!hasForegroundShowcase && hasMultipleShowcase && showcaseBooks && onSelectShowcaseIndex && /* @__PURE__ */ jsxs("div", {
							className: "flex items-center justify-between sm:justify-end gap-4 pt-2 lg:pb-1 shrink-0",
							children: [/* @__PURE__ */ jsx("div", {
								className: "flex items-center gap-2",
								children: showcaseBooks.map((item, idx) => {
									const isActive = idx === activeShowcaseIndex;
									return /* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: () => onSelectShowcaseIndex(idx),
										"aria-label": `Feature ${item.title}`,
										className: `h-1.5 rounded-full transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${isActive ? "w-8 bg-white" : "w-2.5 bg-white/40 hover:bg-white/75"}`
									}, item.id);
								})
							}), /* @__PURE__ */ jsxs("div", {
								className: "flex items-center gap-2",
								children: [
									/* @__PURE__ */ jsxs("span", {
										className: "text-xs font-mono tabular-nums text-white/75 mr-1",
										children: [
											String(activeShowcaseIndex + 1).padStart(2, "0"),
											" /",
											" ",
											String(totalShowcase).padStart(2, "0")
										]
									}),
									/* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: goPrev,
										"aria-label": "Previous featured book cover",
										className: "w-11 h-11 rounded-full border border-white/25 bg-black/30 hover:bg-black/55 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
										children: /* @__PURE__ */ jsx(ChevronLeft, { className: "w-4 h-4" })
									}),
									/* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: goNext,
										"aria-label": "Next featured book cover",
										className: "w-11 h-11 rounded-full border border-white/25 bg-black/30 hover:bg-black/55 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
										children: /* @__PURE__ */ jsx(ChevronRight, { className: "w-4 h-4" })
									})
								]
							})]
						})
					]
				})
			}),
			editionModalOpen && /* @__PURE__ */ jsx("div", {
				role: "dialog",
				"aria-modal": "true",
				"aria-labelledby": "hero-edition-modal-title",
				onClick: () => setEditionModalOpen(false),
				className: "fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 select-text",
				children: /* @__PURE__ */ jsxs("div", {
					onClick: (e) => e.stopPropagation(),
					className: "w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-[#FAFAF8] text-[#161615] border border-[#E5E1D8] rounded-2xl shadow-2xl p-6 sm:p-8 space-y-6",
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: "flex items-start justify-between gap-4 border-b border-[#E5E1D8] pb-4",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "space-y-1",
								children: [
									/* @__PURE__ */ jsx("p", {
										className: "text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium",
										children: customEyebrow || `${book.category} · ${pubYear} · ${publisherName}`
									}),
									/* @__PURE__ */ jsx("h2", {
										id: "hero-edition-modal-title",
										className: "font-serif text-2xl sm:text-3xl font-semibold text-[#161615]",
										children: book.title
									}),
									/* @__PURE__ */ jsxs("p", {
										className: "font-serif italic text-base text-[#5A5751]",
										children: ["by ", authorName]
									})
								]
							}), /* @__PURE__ */ jsx("button", {
								type: "button",
								onClick: () => setEditionModalOpen(false),
								"aria-label": "Close edition overview",
								className: "w-9 h-9 rounded-lg border border-[#D8D3C8] text-[#5A5751] hover:text-[#161615] hover:bg-[#F3F1EC] flex items-center justify-center shrink-0 cursor-pointer",
								children: /* @__PURE__ */ jsx(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ jsx(MarkdownRenderer, {
							content: book.description,
							preserveLineBreaks: true,
							className: "text-sm sm:text-base text-[#3E3B36]"
						}),
						/* @__PURE__ */ jsxs("dl", {
							className: "grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E5E1D8] text-xs",
							children: [
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", {
									className: "text-[#736E65] mb-0.5",
									children: "Publisher"
								}), /* @__PURE__ */ jsx("dd", {
									className: "font-medium text-[#161615]",
									children: publisherName
								})] }),
								book.format && /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", {
									className: "text-[#736E65] mb-0.5",
									children: "Binding"
								}), /* @__PURE__ */ jsx("dd", {
									className: "font-medium text-[#161615]",
									children: book.format
								})] }),
								book.pages && /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", {
									className: "text-[#736E65] mb-0.5",
									children: "Extent"
								}), /* @__PURE__ */ jsxs("dd", {
									className: "font-mono tabular-nums text-[#161615]",
									children: [book.pages, " pages"]
								})] }),
								book.isbn && /* @__PURE__ */ jsxs("div", {
									className: "col-span-2 sm:col-span-3",
									children: [/* @__PURE__ */ jsx("dt", {
										className: "text-[#736E65] mb-0.5",
										children: "ISBN-13"
									}), /* @__PURE__ */ jsx("dd", {
										className: "font-mono tabular-nums text-[#161615]",
										children: book.isbn
									})]
								})
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E1D8]",
							children: [/* @__PURE__ */ jsx("button", {
								type: "button",
								onClick: () => {
									setEditionModalOpen(false);
									onMeetAuthor(book);
								},
								className: "px-4 h-10 text-xs sm:text-sm font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] text-[#161615] cursor-pointer",
								children: heroAuthorBtnLabel
							}), /* @__PURE__ */ jsxs("button", {
								type: "button",
								onClick: () => {
									setEditionModalOpen(false);
									onExploreBook(book);
								},
								className: "inline-flex items-center gap-2 px-5 h-10 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors cursor-pointer",
								children: [/* @__PURE__ */ jsx("span", { children: "View Full Dossier & Plates" }), /* @__PURE__ */ jsx(ArrowDown, { className: "w-4 h-4" })]
							})]
						})
					]
				})
			}),
			buyModalOpen && buyLinks.length > 0 && /* @__PURE__ */ jsx("div", {
				role: "dialog",
				"aria-modal": "true",
				"aria-labelledby": "hero-buy-modal-title",
				onClick: () => setBuyModalOpen(false),
				className: "fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 select-text",
				children: /* @__PURE__ */ jsxs("div", {
					onClick: (e) => e.stopPropagation(),
					className: "w-full max-w-md bg-[#FAFAF8] text-[#161615] border border-[#E5E1D8] rounded-2xl shadow-2xl p-6 sm:p-7 space-y-5",
					children: [/* @__PURE__ */ jsxs("div", {
						className: "flex items-start justify-between gap-4 border-b border-[#E5E1D8] pb-4",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "space-y-1",
							children: [
								/* @__PURE__ */ jsx("p", {
									className: "text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium",
									children: "Available Booksellers"
								}),
								/* @__PURE__ */ jsx("h2", {
									id: "hero-buy-modal-title",
									className: "font-serif text-2xl font-semibold text-[#161615]",
									children: book.title
								}),
								/* @__PURE__ */ jsxs("p", {
									className: "font-serif italic text-sm text-[#5A5751]",
									children: ["by ", authorName]
								})
							]
						}), /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => setBuyModalOpen(false),
							"aria-label": "Close purchase links",
							className: "w-9 h-9 rounded-lg border border-[#D8D3C8] text-[#5A5751] hover:text-[#161615] hover:bg-[#F3F1EC] flex items-center justify-center shrink-0 cursor-pointer",
							children: /* @__PURE__ */ jsx(X, { className: "w-4 h-4" })
						})]
					}), /* @__PURE__ */ jsx("div", {
						className: "space-y-2.5",
						children: buyLinks.map((item) => /* @__PURE__ */ jsxs("a", {
							href: item.url,
							target: "_blank",
							rel: "noopener noreferrer",
							className: "w-full min-h-[48px] px-4 py-3 rounded-xl border border-[#D8D3C8] bg-white hover:border-[#161615] hover:bg-[#F3F1EC] text-sm font-medium text-[#161615] flex items-center justify-between gap-3 transition-colors",
							children: [/* @__PURE__ */ jsxs("span", {
								className: "inline-flex items-center gap-2.5",
								children: [/* @__PURE__ */ jsx(ShoppingBag, {
									className: "w-4 h-4 text-[#B83B28]",
									strokeWidth: 1.75
								}), /* @__PURE__ */ jsx("span", { children: item.label })]
							}), /* @__PURE__ */ jsx(ExternalLink, { className: "w-4 h-4 text-[#736E65]" })]
						}, `${item.label}-${item.url}`))
					})]
				})
			})
		]
	});
};
// src/components/BooksIndexPage.tsx
var BooksIndexPage = ({ books, loading, onSelectBook }) => {
	const [searchQuery, setSearchQuery] = useState("");
	const [sortMode, setSortMode] = useState("alpha-asc");
	const [selectedLanguage, setSelectedLanguage] = useState("All");
	const [selectedLetter, setSelectedLetter] = useState("All");
	const availableLanguages = useMemo(() => {
		const counts = /* @__PURE__ */ new Map();
		for (const book of books) {
			const lang = resolveBookLanguage(book);
			counts.set(lang, (counts.get(lang) || 0) + 1);
		}
		return Array.from(counts.entries()).map(([name, count]) => ({
			name,
			count
		})).sort((a, b) => a.name.localeCompare(b.name));
	}, [books]);
	const booksMatchingLanguage = useMemo(() => {
		if (selectedLanguage === "All") return books;
		return books.filter((book) => resolveBookLanguage(book).toLowerCase() === selectedLanguage.toLowerCase());
	}, [books, selectedLanguage]);
	const availableLetters = useMemo(() => {
		const letters = /* @__PURE__ */ new Set();
		for (const book of booksMatchingLanguage) {
			const first = book.title.trim().charAt(0).toUpperCase();
			if (/[A-Z]/.test(first)) letters.add(first);
		}
		return Array.from(letters).sort((a, b) => a.localeCompare(b));
	}, [booksMatchingLanguage]);
	const displayedBooks = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		return [...booksMatchingLanguage.filter((book) => {
			const first = book.title.trim().charAt(0).toUpperCase();
			const letterMatch = selectedLetter === "All" || first === selectedLetter;
			const queryMatch = !q || book.title.toLowerCase().includes(q) || book.author && book.author.toLowerCase().includes(q) || book.category.toLowerCase().includes(q) || resolveBookLanguage(book).toLowerCase().includes(q);
			return letterMatch && queryMatch;
		})].sort((a, b) => {
			if (sortMode === "alpha-asc") return a.title.localeCompare(b.title, void 0, { sensitivity: "base" });
			if (sortMode === "alpha-desc") return b.title.localeCompare(a.title, void 0, { sensitivity: "base" });
			const yearDiff = (b.publicationYear || 2026) - (a.publicationYear || 2026);
			if (yearDiff !== 0) return yearDiff;
			return a.title.localeCompare(b.title, void 0, { sensitivity: "base" });
		});
	}, [
		booksMatchingLanguage,
		searchQuery,
		selectedLetter,
		sortMode
	]);
	return /* @__PURE__ */ jsxs("main", {
		className: "max-w-[1280px] mx-auto px-4 sm:px-8 py-8 sm:py-14 space-y-6 sm:space-y-8",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "border-b border-[#E5E1D8] pb-5 sm:pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "space-y-1.5",
					children: [
						/* @__PURE__ */ jsx("p", {
							className: "text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium",
							children: "Complete Archive"
						}),
						/* @__PURE__ */ jsxs("h1", {
							className: "font-serif text-3xl sm:text-5xl font-semibold text-[#161615] tracking-tight",
							children: [
								"Publications (",
								displayedBooks.length,
								")"
							]
						}),
						/* @__PURE__ */ jsx("p", {
							className: "text-sm text-[#5A5751]",
							children: "Alphabetical catalogue of h1 Publishing monographs, natural history plates, essays, and chronicles."
						})
					]
				}), /* @__PURE__ */ jsxs("div", {
					className: "flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full md:w-auto",
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: "relative w-full sm:w-64",
							children: [/* @__PURE__ */ jsx(Search, { className: "w-4 h-4 text-[#8A8479] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ jsx("input", {
								type: "search",
								value: searchQuery,
								onChange: (e) => setSearchQuery(e.target.value),
								placeholder: "Search titles or authors...",
								"aria-label": "Search all publications",
								className: "w-full pl-9 pr-3.5 h-10 text-sm bg-white border border-[#D8D3C8] rounded-lg text-[#161615] placeholder:text-[#8A8479] focus:outline-none focus:ring-2 focus:ring-[#161615]"
							})]
						}),
						/* @__PURE__ */ jsxs("select", {
							value: sortMode,
							onChange: (e) => setSortMode(e.target.value),
							"aria-label": "Sort publications",
							className: "h-10 px-3 text-xs sm:text-sm font-medium bg-white border border-[#D8D3C8] rounded-lg text-[#161615] focus:outline-none focus:ring-2 focus:ring-[#161615]",
							children: [
								/* @__PURE__ */ jsx("option", {
									value: "alpha-asc",
									children: "Title: A – Z"
								}),
								/* @__PURE__ */ jsx("option", {
									value: "alpha-desc",
									children: "Title: Z – A"
								}),
								/* @__PURE__ */ jsx("option", {
									value: "year-desc",
									children: "Publication Year: Newest"
								})
							]
						}),
						/* @__PURE__ */ jsxs("select", {
							value: selectedLanguage,
							onChange: (e) => {
								setSelectedLanguage(e.target.value);
								setSelectedLetter("All");
							},
							"aria-label": "Filter publications by language",
							className: "h-10 px-3 text-xs sm:text-sm font-medium bg-white border border-[#D8D3C8] rounded-lg text-[#161615] focus:outline-none focus:ring-2 focus:ring-[#161615]",
							children: [/* @__PURE__ */ jsx("option", {
								value: "All",
								children: "All Languages"
							}), availableLanguages.map((lang) => /* @__PURE__ */ jsxs("option", {
								value: lang.name,
								children: [
									lang.name,
									" (",
									lang.count,
									")"
								]
							}, lang.name))]
						})
					]
				})]
			}),
			availableLetters.length > 1 && /* @__PURE__ */ jsxs("div", {
				role: "group",
				"aria-label": "Filter by starting letter",
				className: "flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1",
				children: [/* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: () => setSelectedLetter("All"),
					className: `px-3 min-h-[34px] text-xs font-medium rounded-md border transition-colors shrink-0 cursor-pointer ${selectedLetter === "All" ? "bg-[#161615] text-white border-[#161615]" : "bg-white text-[#5A5751] border-[#E5E1D8] hover:border-[#161615]"}`,
					children: "All"
				}), availableLetters.map((letter) => /* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: () => setSelectedLetter(letter),
					className: `w-9 min-h-[34px] text-xs font-mono font-medium rounded-md border transition-colors shrink-0 cursor-pointer ${selectedLetter === letter ? "bg-[#161615] text-white border-[#161615]" : "bg-white text-[#5A5751] border-[#E5E1D8] hover:border-[#161615]"}`,
					children: letter
				}, letter))]
			}),
			loading ? /* @__PURE__ */ jsx("div", {
				className: "py-16 text-center text-sm text-[#6B665D]",
				children: "Loading h1 Publishing archive..."
			}) : displayedBooks.length === 0 ? /* @__PURE__ */ jsxs("div", {
				className: "py-16 text-center space-y-3 border border-[#E5E1D8] bg-white rounded-xl",
				children: [
					/* @__PURE__ */ jsx("h2", {
						className: "font-serif text-2xl font-semibold text-[#161615]",
						children: "No titles found"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-sm text-[#6B665D]",
						children: "Clear your search, language, or starting letter filter to view all publications."
					}),
					/* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: () => {
							setSearchQuery("");
							setSelectedLanguage("All");
							setSelectedLetter("All");
						},
						className: "px-4 py-2 text-xs font-medium bg-[#161615] text-white rounded-lg cursor-pointer",
						children: "Show All Publications"
					})
				]
			}) : /* @__PURE__ */ jsx("div", {
				className: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-7 sm:gap-y-11",
				children: displayedBooks.map((book) => /* @__PURE__ */ jsx("article", {
					className: "group flex flex-col justify-between",
					children: /* @__PURE__ */ jsxs("a", {
						href: `/books/${getBookSlug(book)}`,
						onClick: (e) => onSelectBook(book, e),
						className: "w-full h-full flex flex-col justify-between text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xl",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "w-full",
							children: [
								/* @__PURE__ */ jsx("div", {
									className: "aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] mb-3.5 transition-transform duration-200 group-hover:-translate-y-0.5",
									children: /* @__PURE__ */ jsx(BookImage, {
										src: book.images[0] || "",
										alt: book.title,
										className: "w-full h-full object-cover"
									})
								}),
								/* @__PURE__ */ jsxs("p", {
									className: "text-xs text-[#6B665D] truncate mb-1",
									children: [
										book.author || "h1 Editorial",
										" · ",
										book.publicationYear || 2026,
										" · ",
										book.category
									]
								}),
								/* @__PURE__ */ jsx("h2", {
									className: "font-serif text-xl font-semibold text-[#161615] leading-snug group-hover:text-[#7A3222] transition-colors line-clamp-2 mb-2",
									children: book.title
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-xs sm:text-sm text-[#5A5751] line-clamp-2 leading-relaxed mb-3",
									children: /* @__PURE__ */ jsx(InlineMarkdown, {
										text: stripBlockPrefixes(book.description),
										allowLinks: false
									})
								})
							]
						}), /* @__PURE__ */ jsxs("div", {
							className: "w-full pt-2.5 flex items-center justify-between gap-2 border-t border-[#ECE8DF] text-xs text-[#5A5751]",
							children: [/* @__PURE__ */ jsx("span", {
								className: "truncate",
								children: book.publisher || "h1 Publishing"
							}), /* @__PURE__ */ jsxs("span", {
								className: "inline-flex items-center gap-1 font-medium group-hover:text-[#7A3222] transition-colors",
								children: [/* @__PURE__ */ jsx("span", { children: "Explore Book" }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-3.5 h-3.5" })]
							})]
						})]
					})
				}, book.id))
			})
		]
	});
};
// src/components/CategoryCarousel.tsx
var CategoryCarousel = ({ category, books, onSelectBook }) => {
	const trackRef = useRef(null);
	const scrollTrack = (direction) => {
		const el = trackRef.current;
		if (!el) return;
		const firstCard = el.querySelector("article");
		const cardStep = firstCard ? firstCard.offsetWidth + 16 : 280;
		const step = el.clientWidth < 640 ? cardStep : Math.max(cardStep, el.clientWidth * .75);
		if (direction === "prev" && el.scrollLeft <= 4) {
			el.scrollTo({
				left: el.scrollWidth,
				behavior: "smooth"
			});
			return;
		}
		if (direction === "next" && el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) {
			el.scrollTo({
				left: 0,
				behavior: "smooth"
			});
			return;
		}
		el.scrollBy({
			left: direction === "next" ? step : -step,
			behavior: "smooth"
		});
	};
	if (books.length === 0) return null;
	return /* @__PURE__ */ jsxs("section", {
		"aria-labelledby": `cat-${category.replace(/\s+/g, "-").toLowerCase()}`,
		className: "py-7 sm:py-9 border-t border-[#E5E1D8]",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "flex items-end justify-between gap-4 mb-5 sm:mb-6",
			children: [/* @__PURE__ */ jsx("div", {
				className: "min-w-0",
				children: /* @__PURE__ */ jsx("h2", {
					id: `cat-${category.replace(/\s+/g, "-").toLowerCase()}`,
					className: "font-serif text-xl sm:text-3xl font-semibold text-[#161615] tracking-tight truncate",
					children: category
				})
			}), books.length > 4 && /* @__PURE__ */ jsxs("div", {
				className: "flex items-center gap-2 shrink-0",
				children: [/* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: () => scrollTrack("prev"),
					"aria-label": `Scroll ${category} left`,
					className: "w-11 h-11 sm:w-10 sm:h-10 rounded-lg border border-[#D8D3C8] bg-white text-[#161615] hover:bg-[#F3F1EC] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615]",
					children: /* @__PURE__ */ jsx(ChevronLeft, { className: "w-4 h-4" })
				}), /* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: () => scrollTrack("next"),
					"aria-label": `Scroll ${category} right`,
					className: "w-11 h-11 sm:w-10 sm:h-10 rounded-lg border border-[#D8D3C8] bg-white text-[#161615] hover:bg-[#F3F1EC] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615]",
					children: /* @__PURE__ */ jsx(ChevronRight, { className: "w-4 h-4" })
				})]
			})]
		}), /* @__PURE__ */ jsx("div", {
			ref: trackRef,
			className: "flex gap-4 sm:gap-6 overflow-x-auto no-scrollbar snap-x snap-proximity md:snap-mandatory overscroll-x-contain touch-pan-x pb-2",
			children: books.map((book) => /* @__PURE__ */ jsx("article", {
				className: "snap-start shrink-0 w-[56vw] max-w-[230px] sm:max-w-none sm:w-[31%] lg:w-[23.5%] flex flex-col justify-between group",
				children: /* @__PURE__ */ jsxs("a", {
					href: `/books/${getBookSlug(book)}`,
					onClick: (e) => onSelectBook(book, e),
					className: "w-full h-full flex flex-col justify-between text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xl",
					children: [/* @__PURE__ */ jsxs("div", {
						className: "w-full",
						children: [
							/* @__PURE__ */ jsx("div", {
								className: "aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] mb-3.5 sm:mb-4 transition-transform duration-200 group-hover:-translate-y-0.5",
								children: /* @__PURE__ */ jsx(BookImage, {
									src: book.images[0] || "",
									alt: book.title,
									className: "w-full h-full object-cover"
								})
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "flex items-center gap-1.5 sm:gap-2 text-xs text-[#6B665D] mb-1",
								children: [
									/* @__PURE__ */ jsx("span", {
										className: "truncate",
										children: book.author || "h1 Editorial"
									}),
									/* @__PURE__ */ jsx("span", {
										"aria-hidden": "true",
										children: "·"
									}),
									/* @__PURE__ */ jsx("span", {
										className: "tabular-nums shrink-0",
										children: book.publicationYear || 2026
									})
								]
							}),
							/* @__PURE__ */ jsx("h3", {
								className: "font-serif text-base sm:text-xl font-semibold text-[#161615] leading-snug group-hover:text-[#7A3222] transition-colors line-clamp-2 mb-2",
								children: book.title
							})
						]
					}), /* @__PURE__ */ jsxs("div", {
						className: "w-full pt-2.5 flex items-center justify-between gap-2 border-t border-[#ECE8DF] text-xs text-[#5A5751]",
						children: [/* @__PURE__ */ jsx("span", {
							className: "truncate",
							children: book.publisher || "h1 Publishing"
						}), /* @__PURE__ */ jsxs("span", {
							className: "inline-flex items-center gap-1 font-medium group-hover:text-[#7A3222] transition-colors whitespace-nowrap shrink-0",
							children: [/* @__PURE__ */ jsx("span", { children: "Open Edition" }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-3.5 h-3.5" })]
						})]
					})]
				})
			}, book.id))
		})]
	});
};
// src/components/ErrorBoundary.tsx
var ErrorBoundary = class extends Component {
	constructor(..._args) {
		super(..._args);
		this.state = {
			hasError: false,
			errorMessage: ""
		};
	}
	static getDerivedStateFromError(error) {
		return {
			hasError: true,
			errorMessage: error.message || "An unexpected error occurred."
		};
	}
	componentDidCatch(error, errorInfo) {
		console.error("Uncaught ErrorBoundary exception:", error, errorInfo);
	}
	render() {
		if (this.state.hasError) {
			let friendly = "An unexpected issue interrupted this view. Please reload to continue.";
			try {
				const parsed = JSON.parse(this.state.errorMessage);
				if (parsed && parsed.error) friendly = "Could not load requested data right now. Please sign in or reload the page.";
			} catch {
				if (this.state.errorMessage && this.state.errorMessage.length < 180) friendly = this.state.errorMessage;
			}
			return /* @__PURE__ */ jsx("div", {
				className: "min-h-screen bg-[#FAFAF8] text-[#161615] flex items-center justify-center p-6",
				children: /* @__PURE__ */ jsxs("div", {
					className: "max-w-lg w-full bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-4",
					children: [
						/* @__PURE__ */ jsx("p", {
							className: "text-xs font-mono text-[#B83B28]",
							children: "h1 Publishing · Recovery"
						}),
						/* @__PURE__ */ jsx("h1", {
							className: "text-2xl font-serif font-semibold text-[#161615]",
							children: "Something interrupted the reading room"
						}),
						/* @__PURE__ */ jsx("p", {
							className: "text-sm text-[#5A5751] leading-relaxed break-words",
							children: friendly
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => window.location.reload(),
							className: "px-4 py-2 text-sm font-medium bg-[#161615] text-white rounded-lg hover:bg-[#2A2A28] transition-colors whitespace-nowrap",
							children: "Reload Storefront"
						})
					]
				})
			});
		}
		return this.props.children;
	}
};
// src/components/Navbar.tsx
var Navbar = ({ currentView, currentUser, userAccount, isAdmin, overlayHero = false, onNavigate }) => {
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
	const [avatarFailed, setAvatarFailed] = useState(false);
	const [scrolled, setScrolled] = useState(false);
	useEffect(() => {
		const onScroll = () => {
			setScrolled(window.scrollY > 40);
		};
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);
	const navItems = [
		{
			label: "Home",
			view: "home",
			activeMatch: ["home"]
		},
		{
			label: "Books",
			view: "books",
			activeMatch: ["books", "product"]
		},
		{
			label: "News",
			view: "news",
			activeMatch: ["news"]
		},
		...Boolean(currentUser && isAdmin) ? [{
			label: "Admin",
			view: "admin",
			activeMatch: ["admin"]
		}] : []
	];
	const handleNavClick = (item) => {
		setMobileMenuOpen(false);
		onNavigate(item.view);
	};
	const displayName = userAccount?.fullName || currentUser?.displayName || currentUser?.email || "Account";
	const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("");
	const isTransparentHeroMode = overlayHero && !scrolled;
	const isDarkSurface = overlayHero;
	return /* @__PURE__ */ jsxs("header", {
		className: overlayHero ? isTransparentHeroMode ? "fixed top-0 left-0 right-0 z-40 bg-transparent border-b border-white/15 text-[#FAFAF8] transition-colors duration-300" : "fixed top-0 left-0 right-0 z-40 bg-[#141413]/80 backdrop-blur-md border-b border-white/15 text-[#FAFAF8] transition-colors duration-300" : "sticky top-0 z-40 bg-[#FAFAF8]/95 backdrop-blur-md border-b border-[#E5E1D8] text-[#161615] transition-colors duration-300",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "max-w-[1360px] mx-auto px-4 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-4 lg:gap-8",
			children: [
				/* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: () => {
						setMobileMenuOpen(false);
						onNavigate("home");
					},
					className: `font-serif text-lg sm:text-xl font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 rounded-xs ${isDarkSurface ? "text-[#FAFAF8] focus-visible:ring-white" : "text-[#161615] focus-visible:ring-[#161615]"}`,
					children: "h1 Publishing"
				}),
				/* @__PURE__ */ jsx("nav", {
					"aria-label": "Primary",
					className: `hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium ${isDarkSurface ? "text-[#E8E3D9]" : "text-[#5A5751]"}`,
					children: navItems.map((item) => {
						const isActive = item.activeMatch?.includes(currentView) ?? false;
						return /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => handleNavClick(item),
							className: `whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 rounded-xs ${isDarkSurface ? isActive ? "border-white text-white focus-visible:ring-white" : "border-transparent hover:text-white hover:border-white/50 focus-visible:ring-white" : isActive ? "border-[#161615] text-[#161615] focus-visible:ring-[#161615]" : "border-transparent hover:text-[#161615] hover:border-[#C9C3B8] focus-visible:ring-[#161615]"}`,
							children: item.label
						}, item.label);
					})
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "flex items-center gap-2 sm:gap-2.5 shrink-0",
					children: [currentUser ? /* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: () => {
							setMobileMenuOpen(false);
							onNavigate("account");
						},
						"aria-label": `Open account for ${displayName}`,
						title: displayName,
						className: `w-10 h-10 rounded-full overflow-hidden border transition-all flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${isDarkSurface ? currentView === "account" ? "border-white ring-2 ring-white/40 bg-white/20 text-white focus-visible:ring-white" : "border-white/30 hover:border-white bg-black/30 backdrop-blur-md text-white focus-visible:ring-white" : currentView === "account" ? "border-[#161615] ring-2 ring-[#161615]/20 bg-[#EFECE5] text-[#161615] focus-visible:ring-[#161615]" : "border-[#D8D3C8] hover:border-[#161615] bg-[#EFECE5] text-[#161615] focus-visible:ring-[#161615]"}`,
						children: currentUser.photoURL && !avatarFailed ? /* @__PURE__ */ jsx("img", {
							src: currentUser.photoURL,
							alt: displayName,
							referrerPolicy: "no-referrer",
							onError: () => setAvatarFailed(true),
							className: "w-full h-full object-cover"
						}) : /* @__PURE__ */ jsx("span", {
							className: "text-xs font-semibold tracking-tight",
							children: initials || "h1"
						})
					}) : /* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: () => {
							setMobileMenuOpen(false);
							onNavigate("account");
						},
						"aria-label": "Account",
						title: "Account",
						className: `w-10 h-10 rounded-full border transition-all flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${isDarkSurface ? currentView === "account" ? "bg-white/25 border-white text-white focus-visible:ring-white" : "bg-black/25 backdrop-blur-md border-white/30 text-white hover:bg-white/20 hover:border-white focus-visible:ring-white" : currentView === "account" ? "bg-[#EFECE5] border-[#161615] text-[#161615] focus-visible:ring-[#161615]" : "bg-white border-[#D8D3C8] text-[#161615] hover:bg-[#F3F1EC] hover:border-[#161615] focus-visible:ring-[#161615]"}`,
						children: /* @__PURE__ */ jsx(User, {
							className: "w-4 h-4 shrink-0",
							strokeWidth: 1.75
						})
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: () => setMobileMenuOpen((prev) => !prev),
						"aria-label": mobileMenuOpen ? "Close navigation menu" : "Open navigation menu",
						className: `md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border transition-colors shrink-0 cursor-pointer ${isDarkSurface ? "border-white/25 bg-black/30 backdrop-blur-md text-white hover:bg-white/15" : "border-[#E5E1D8] bg-white text-[#161615] hover:bg-[#F3F1EC]"}`,
						children: mobileMenuOpen ? /* @__PURE__ */ jsx(X, { className: "w-5 h-5" }) : /* @__PURE__ */ jsx(Menu, { className: "w-5 h-5" })
					})]
				})
			]
		}), mobileMenuOpen && /* @__PURE__ */ jsx("nav", {
			"aria-label": "Mobile Navigation",
			className: `md:hidden border-t px-4 py-3 flex flex-col gap-1 ${isDarkSurface ? "border-white/15 bg-[#141413]/92 backdrop-blur-lg text-[#FAFAF8]" : "border-[#E5E1D8] bg-[#FAFAF8] text-[#161615]"}`,
			children: navItems.map((item) => {
				const isActive = item.activeMatch?.includes(currentView) ?? false;
				return /* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: () => handleNavClick(item),
					className: `text-left px-3.5 min-h-[44px] text-sm font-medium rounded-lg transition-colors whitespace-nowrap flex items-center justify-between cursor-pointer ${isDarkSurface ? isActive ? "bg-white/15 text-white" : "text-[#E8E3D9] hover:bg-white/10" : isActive ? "bg-[#EFECE5] text-[#161615]" : "text-[#161615] hover:bg-[#F3F1EC]"}`,
					children: /* @__PURE__ */ jsx("span", { children: item.label })
				}, item.label);
			})
		})]
	});
};
// src/components/NewsPage.tsx
var NewsPage = ({ posts, loading, isAdmin, focusedPostId, onEditNewsInAdmin, onNavigatePath }) => {
	useEffect(() => {
		if (loading || !focusedPostId) return;
		const timer = window.setTimeout(() => {
			const target = document.getElementById(`news-${focusedPostId}`);
			if (target) target.scrollIntoView({
				behavior: "smooth",
				block: "start"
			});
		}, 90);
		return () => window.clearTimeout(timer);
	}, [
		loading,
		focusedPostId,
		posts
	]);
	return /* @__PURE__ */ jsxs("main", {
		className: "max-w-[1040px] mx-auto px-3.5 sm:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "border-b border-[#E5E1D8] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4",
			children: [/* @__PURE__ */ jsxs("div", {
				className: "space-y-1.5",
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "text-xs font-mono text-[#736E65]",
						children: "h1publishing.com/news"
					}),
					/* @__PURE__ */ jsx("h1", {
						className: "font-serif text-3xl sm:text-4xl font-semibold text-[#161615] tracking-tight",
						children: "New Releases & Press Dispatches"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-sm text-[#5A5751]",
						children: "Announcements of new printings, upcoming monographs, and editorial notes from h1 Publishing."
					})
				]
			}), isAdmin && /* @__PURE__ */ jsxs("button", {
				type: "button",
				onClick: onEditNewsInAdmin,
				className: "inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer",
				children: [/* @__PURE__ */ jsx(Edit3, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: "Edit News Releases" })]
			})]
		}), loading ? /* @__PURE__ */ jsx("div", {
			className: "py-16 text-center text-sm text-[#6B665D]",
			children: "Loading release dispatches..."
		}) : posts.length === 0 ? /* @__PURE__ */ jsxs("div", {
			className: "bg-white border border-[#E5E1D8] rounded-xl p-10 text-center space-y-2.5",
			children: [
				/* @__PURE__ */ jsx(Newspaper, {
					className: "w-7 h-7 text-[#8A8479] mx-auto",
					strokeWidth: 1.5
				}),
				/* @__PURE__ */ jsx("h2", {
					className: "font-serif text-xl font-semibold text-[#161615]",
					children: "No release dispatches yet"
				}),
				/* @__PURE__ */ jsx("p", {
					className: "text-sm text-[#6B665D]",
					children: "Upcoming announcements for new book releases will appear here."
				})
			]
		}) : /* @__PURE__ */ jsx("div", {
			className: "space-y-10 sm:space-y-12",
			children: posts.map((post) => {
				const isFocused = Boolean(focusedPostId && post.id === focusedPostId);
				return /* @__PURE__ */ jsxs("article", {
					id: `news-${post.id}`,
					className: `bg-white border rounded-xl overflow-hidden scroll-mt-24 transition-shadow ${isFocused ? "border-[#7A3222] ring-1 ring-[#7A3222]/25" : "border-[#E5E1D8]"}`,
					children: [post.coverImage && /* @__PURE__ */ jsx("div", {
						className: "aspect-[16/7] w-full overflow-hidden bg-[#EFECE5] border-b border-[#E5E1D8]",
						children: /* @__PURE__ */ jsx(BookImage, {
							src: post.coverImage,
							alt: post.title,
							className: "w-full h-full object-cover"
						})
					}), /* @__PURE__ */ jsxs("div", {
						className: "p-5 sm:p-8 lg:p-10 space-y-5",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "space-y-2.5 border-b border-[#ECE8DF] pb-5",
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "inline-flex items-center gap-2 text-xs font-mono text-[#736E65] tabular-nums",
									children: [/* @__PURE__ */ jsx(Calendar, { className: "w-3.5 h-3.5 text-[#B83B28]" }), /* @__PURE__ */ jsx("time", {
										dateTime: post.publishedDate,
										children: post.publishedDate
									})]
								}),
								/* @__PURE__ */ jsx("h2", {
									className: "font-serif text-2xl sm:text-3xl font-semibold text-[#161615] leading-tight",
									children: post.title
								}),
								post.summary && /* @__PURE__ */ jsx("p", {
									className: "text-sm sm:text-base text-[#5A5751] leading-relaxed",
									children: post.summary
								})
							]
						}), /* @__PURE__ */ jsx(MarkdownRenderer, {
							content: post.markdownContent,
							onNavigatePath
						})]
					})]
				}, post.id);
			})
		})]
	});
};
// src/components/ProductPage.tsx
var SPEC_ICONS = [
	BookOpen,
	Layers,
	ShieldCheck,
	Compass
];
var ProductPage = ({ product, relatedBooks, storefrontSettings, onMorePublications, onMeetAuthor, onSelectBook }) => {
	useEffect(() => {
		window.scrollTo({
			top: 0,
			behavior: "smooth"
		});
	}, [product.id]);
	const scrollToBookDetails = () => {
		const el = document.getElementById("book-details");
		if (el) el.scrollIntoView({
			behavior: "smooth",
			block: "start"
		});
	};
	const secondaryPlates = product.images.slice(1);
	const pubYear = product.publicationYear || 2026;
	const publisherName = product.publisher?.trim() || "h1 Publishing";
	const resolvedSpecs = product.productionSpecs !== void 0 ? product.productionSpecs : DEFAULT_PRODUCTION_SPECS;
	const showSpecsCard = product.showProductionSpecs !== false && resolvedSpecs.length > 0;
	const buyLinks = React.useMemo(() => resolveBookBuyLinks(product, storefrontSettings), [product, storefrontSettings]);
	return /* @__PURE__ */ jsxs("main", {
		className: "flex-1",
		children: [/* @__PURE__ */ jsx(BookCoverHero, {
			book: product,
			storefrontSettings,
			onExploreBook: scrollToBookDetails,
			onMeetAuthor,
			onMorePublications
		}), /* @__PURE__ */ jsxs("div", {
			id: "book-details",
			className: "max-w-[1280px] mx-auto px-4 sm:px-8 py-12 sm:py-16 space-y-14 sm:space-y-16 scroll-mt-20",
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start",
					children: [/* @__PURE__ */ jsxs("div", {
						className: showSpecsCard ? "lg:col-span-7 space-y-7" : "lg:col-span-12 max-w-4xl space-y-7",
						children: [
							/* @__PURE__ */ jsxs("div", {
								className: "space-y-4",
								children: [
									/* @__PURE__ */ jsx("p", {
										className: "text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium",
										children: "Edition Synopsis & Editorial Note"
									}),
									/* @__PURE__ */ jsx("h2", {
										className: "font-serif text-3xl sm:text-4xl font-semibold text-[#161615]",
										children: product.title
									}),
									/* @__PURE__ */ jsx(MarkdownRenderer, {
										content: product.description,
										variant: "editorial",
										preserveLineBreaks: true
									})
								]
							}),
							buyLinks.length > 0 && /* @__PURE__ */ jsx("div", {
								className: "pt-2 flex flex-wrap items-center gap-3",
								children: buyLinks.map((item) => /* @__PURE__ */ jsxs("a", {
									href: item.url,
									target: "_blank",
									rel: "noopener noreferrer",
									className: "inline-flex items-center gap-2 px-4 min-h-[44px] text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors whitespace-nowrap",
									children: [
										/* @__PURE__ */ jsx(ShoppingBag, {
											className: "w-4 h-4",
											strokeWidth: 1.75
										}),
										/* @__PURE__ */ jsx("span", { children: item.label }),
										/* @__PURE__ */ jsx(ExternalLink, { className: "w-3.5 h-3.5 opacity-75" })
									]
								}, `${item.label}-${item.url}`))
							}),
							/* @__PURE__ */ jsxs("dl", {
								className: "grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5 pt-6 border-t border-[#E5E1D8] text-xs sm:text-sm",
								children: [
									/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", {
										className: "text-[#736E65] mb-1",
										children: "Author"
									}), /* @__PURE__ */ jsx("dd", {
										className: "text-[#161615] font-medium",
										children: /* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => onMeetAuthor(product),
											className: "hover:underline text-left cursor-pointer",
											children: product.author || "h1 Editorial"
										})
									})] }),
									/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", {
										className: "text-[#736E65] mb-1",
										children: "Genre / Category"
									}), /* @__PURE__ */ jsx("dd", {
										className: "text-[#161615] font-medium",
										children: product.category
									})] }),
									/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", {
										className: "text-[#736E65] mb-1",
										children: "Publication Year"
									}), /* @__PURE__ */ jsx("dd", {
										className: "text-[#161615] font-mono tabular-nums",
										children: pubYear
									})] }),
									/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", {
										className: "text-[#736E65] mb-1",
										children: "Publisher"
									}), /* @__PURE__ */ jsx("dd", {
										className: "text-[#161615] font-medium",
										children: publisherName
									})] }),
									product.format && /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", {
										className: "text-[#736E65] mb-1",
										children: "Binding & Trim"
									}), /* @__PURE__ */ jsx("dd", {
										className: "text-[#161615] font-medium",
										children: product.format
									})] }),
									product.pages && /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", {
										className: "text-[#736E65] mb-1",
										children: "Extent"
									}), /* @__PURE__ */ jsxs("dd", {
										className: "text-[#161615] font-mono tabular-nums",
										children: [product.pages, " pages"]
									})] }),
									product.isbn && /* @__PURE__ */ jsxs("div", {
										className: "col-span-2 sm:col-span-3",
										children: [/* @__PURE__ */ jsx("dt", {
											className: "text-[#736E65] mb-1",
											children: "ISBN-13 Archive Record"
										}), /* @__PURE__ */ jsx("dd", {
											className: "text-[#161615] font-mono tabular-nums",
											children: product.isbn
										})]
									})
								]
							})
						]
					}), showSpecsCard && /* @__PURE__ */ jsx("section", {
						"aria-label": "Production & Archival Standards",
						className: "lg:col-span-5 border border-[#E5E1D8] bg-white rounded-xl divide-y divide-[#ECE8DF]",
						children: resolvedSpecs.map((spec, idx) => {
							const Icon = SPEC_ICONS[idx % SPEC_ICONS.length];
							return /* @__PURE__ */ jsxs("div", {
								className: "p-5 flex items-start gap-3.5",
								children: [/* @__PURE__ */ jsx(Icon, {
									className: "w-4 h-4 text-[#736E65] mt-0.5 shrink-0",
									strokeWidth: 1.75
								}), /* @__PURE__ */ jsxs("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ jsx("h3", {
										className: "font-sans text-sm font-semibold text-[#161615]",
										children: spec.title
									}), spec.detail && /* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#6B665D] leading-relaxed",
										children: spec.detail
									})]
								})]
							}, `${spec.title}-${idx}`);
						})
					})]
				}),
				secondaryPlates.length > 0 && /* @__PURE__ */ jsxs("section", {
					className: "pt-10 border-t border-[#E5E1D8] space-y-6",
					children: [/* @__PURE__ */ jsxs("div", {
						className: "space-y-1",
						children: [/* @__PURE__ */ jsx("p", {
							className: "text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium",
							children: "Interior Specimens"
						}), /* @__PURE__ */ jsx("h2", {
							className: "font-serif text-2xl sm:text-3xl font-semibold text-[#161615]",
							children: "Spreads & Archival Colophon"
						})]
					}), /* @__PURE__ */ jsx("div", {
						className: "grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8",
						children: secondaryPlates.map((plateUrl, idx) => /* @__PURE__ */ jsxs("figure", {
							className: "space-y-2",
							children: [/* @__PURE__ */ jsx("div", {
								className: "aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E5E1D8] bg-[#F3F1EC]",
								children: /* @__PURE__ */ jsx(BookImage, {
									src: plateUrl,
									alt: `${product.title} — specimen plate ${idx + 1}`,
									className: "w-full h-full object-cover"
								})
							}), /* @__PURE__ */ jsxs("figcaption", {
								className: "text-xs font-serif italic text-[#6B665D]",
								children: [
									"Fig. ",
									idx + 1,
									" — Interior plate & colophon study for ",
									product.title
								]
							})]
						}, `${plateUrl}-${idx}`))
					})]
				}),
				relatedBooks.length > 0 && /* @__PURE__ */ jsxs("section", {
					className: "pt-10 border-t border-[#E5E1D8]",
					children: [/* @__PURE__ */ jsxs("div", {
						className: "flex items-end justify-between gap-4 mb-6",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ jsx("p", {
								className: "text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium",
								children: "Related Publications"
							}), /* @__PURE__ */ jsxs("h2", {
								className: "font-serif text-2xl sm:text-3xl font-semibold text-[#161615]",
								children: ["More in ", product.category]
							})]
						}), /* @__PURE__ */ jsxs("button", {
							type: "button",
							onClick: onMorePublications,
							className: "inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#161615] hover:underline whitespace-nowrap cursor-pointer",
							children: [/* @__PURE__ */ jsx("span", { children: "All Publications" }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-3.5 h-3.5" })]
						})]
					}), /* @__PURE__ */ jsx("div", {
						className: "flex gap-4 overflow-x-auto no-scrollbar snap-x snap-proximity md:snap-mandatory overscroll-x-contain touch-pan-x sm:grid sm:grid-cols-3 sm:gap-6",
						children: relatedBooks.slice(0, 3).map((item) => /* @__PURE__ */ jsxs("a", {
							href: `/books/${getBookSlug(item)}`,
							onClick: (e) => onSelectBook(item, e),
							className: "snap-start shrink-0 w-[56vw] max-w-[230px] sm:max-w-none sm:w-auto text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xl block",
							children: [
								/* @__PURE__ */ jsx("div", {
									className: "aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] mb-3 transition-transform duration-200 group-hover:-translate-y-0.5",
									children: /* @__PURE__ */ jsx(BookImage, {
										src: item.images[0] || "",
										alt: item.title,
										className: "w-full h-full object-cover"
									})
								}),
								/* @__PURE__ */ jsxs("p", {
									className: "text-xs text-[#6B665D] mb-1",
									children: [
										item.author || "h1 Editorial",
										" · ",
										item.publicationYear || 2026
									]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "flex items-baseline justify-between gap-3",
									children: [/* @__PURE__ */ jsx("h3", {
										className: "font-serif text-lg font-semibold text-[#161615] group-hover:text-[#7A3222] transition-colors line-clamp-1",
										children: item.title
									}), /* @__PURE__ */ jsx(ArrowRight, { className: "w-3.5 h-3.5 text-[#736E65] shrink-0 transition-transform group-hover:translate-x-0.5" })]
								})
							]
						}, item.id))
					})]
				})
			]
		})]
	});
};
// src/components/TermsAcceptanceModal.tsx
var TermsAcceptanceModal = ({ open, user, userAccount, storefrontSettings, onAccepted, onDeclineSignOut }) => {
	const [agreed, setAgreed] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [declining, setDeclining] = useState(false);
	const [errorMsg, setErrorMsg] = useState(null);
	useEffect(() => {
		if (!open) {
			setAgreed(false);
			setErrorMsg(null);
			return;
		}
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		return () => {
			document.body.style.overflow = prevOverflow;
		};
	}, [open]);
	if (!open) return null;
	const termsTitle = storefrontSettings.termsTitle.trim() || "Terms & Conditions";
	const currentVersion = storefrontSettings.termsVersion || 1;
	const isReacceptance = Boolean(userAccount?.termsAccepted && (userAccount.termsAcceptedVersion ?? 0) > 0 && (userAccount.termsAcceptedVersion ?? 0) < currentVersion);
	const handleAccept = async (e) => {
		e.preventDefault();
		if (!agreed || submitting || declining) return;
		setErrorMsg(null);
		setSubmitting(true);
		try {
			onAccepted(await acceptUserTermsAndSyncProfile(user, currentVersion));
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Could not save your acceptance right now. Please try again.");
		} finally {
			setSubmitting(false);
		}
	};
	const handleDecline = async () => {
		if (submitting || declining) return;
		setErrorMsg(null);
		setDeclining(true);
		try {
			await onDeclineSignOut();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Could not sign out right now. Please try again.");
		} finally {
			setDeclining(false);
		}
	};
	return /* @__PURE__ */ jsx("div", {
		role: "dialog",
		"aria-modal": "true",
		"aria-labelledby": "terms-modal-title",
		className: "fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-6 bg-[#161615]/65 backdrop-blur-xs",
		children: /* @__PURE__ */ jsxs("form", {
			onSubmit: handleAccept,
			className: "w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#FAFAF8] border border-[#E5E1D8] rounded-2xl shadow-2xl overflow-hidden",
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: "px-5 py-4 sm:px-7 sm:py-5 border-b border-[#E5E1D8] bg-[#F3F1EC] space-y-1.5",
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#7A3222]",
							children: [/* @__PURE__ */ jsxs("span", {
								className: "inline-flex items-center gap-1.5",
								children: [/* @__PURE__ */ jsx(ShieldCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Reader Agreement Required" })]
							}), /* @__PURE__ */ jsxs("span", {
								className: "text-[#6B665D] tabular-nums",
								children: [
									"v",
									currentVersion,
									".0 · ",
									storefrontSettings.termsUpdatedDate || "2026-12-15"
								]
							})]
						}),
						/* @__PURE__ */ jsx("h2", {
							id: "terms-modal-title",
							className: "font-serif text-xl sm:text-2xl font-semibold text-[#161615] leading-snug",
							children: termsTitle
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "text-xs text-[#5A5751] leading-relaxed",
							children: [
								"Signed in as ",
								/* @__PURE__ */ jsx("span", {
									className: "font-mono text-[#161615]",
									children: user.email
								}),
								".",
								" ",
								isReacceptance ? "Our Terms & Conditions have been updated. Please review and accept the latest edition to continue." : "Please review and accept our Terms & Conditions to complete your reader sign-in."
							]
						})
					]
				}),
				/* @__PURE__ */ jsx("div", {
					className: "flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6 bg-white",
					children: /* @__PURE__ */ jsx(MarkdownRenderer, { content: storefrontSettings.termsContent })
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "px-5 py-4 sm:px-7 sm:py-5 border-t border-[#E5E1D8] bg-[#FAF8F4] space-y-4",
					children: [
						errorMsg && /* @__PURE__ */ jsx("div", {
							role: "alert",
							className: "p-3 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-xs text-[#9F3120]",
							children: errorMsg
						}),
						/* @__PURE__ */ jsxs("label", {
							className: "flex items-start gap-3 text-xs sm:text-sm text-[#161615] cursor-pointer select-none",
							children: [/* @__PURE__ */ jsx("input", {
								type: "checkbox",
								checked: agreed,
								onChange: (e) => setAgreed(e.target.checked),
								className: "mt-0.5 w-4 h-4 accent-[#B83B28] shrink-0"
							}), /* @__PURE__ */ jsxs("span", {
								className: "leading-snug",
								children: [
									"I have read and agree to the",
									" ",
									/* @__PURE__ */ jsx("span", {
										className: "font-semibold",
										children: termsTitle
									}),
									" (Version",
									" ",
									currentVersion,
									".0)."
								]
							})]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5",
							children: [/* @__PURE__ */ jsxs("button", {
								type: "button",
								disabled: submitting || declining,
								onClick: () => void handleDecline(),
								className: "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium border border-[#D8D3C8] bg-white hover:bg-[#F3F1EC] disabled:opacity-50 text-[#161615] rounded-lg transition-colors cursor-pointer",
								children: [/* @__PURE__ */ jsx(LogOut, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: declining ? "Signing Out..." : "Decline & Sign Out" })]
							}), /* @__PURE__ */ jsxs("button", {
								type: "submit",
								disabled: !agreed || submitting || declining,
								className: "inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-45 disabled:hover:bg-[#161615] text-white rounded-lg transition-colors cursor-pointer",
								children: [/* @__PURE__ */ jsx(Check, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: submitting ? "Confirming..." : "Accept & Continue" })]
							})]
						})
					]
				})
			]
		})
	});
};
// src/components/TermsPage.tsx
var TermsPage = ({ storefrontSettings, isAdmin, onEditTermsInAdmin, onNavigate, onNavigatePath }) => {
	const termsTitle = storefrontSettings.termsTitle.trim() || "Terms & Conditions";
	if (!storefrontSettings.termsEnabled && !isAdmin) return /* @__PURE__ */ jsx("main", {
		className: "max-w-[960px] mx-auto px-3.5 sm:px-8 py-12 sm:py-16",
		children: /* @__PURE__ */ jsxs("div", {
			className: "bg-white border border-[#E5E1D8] rounded-xl p-8 sm:p-10 text-center space-y-4",
			children: [
				/* @__PURE__ */ jsx(FileText, {
					className: "w-7 h-7 text-[#8A8479] mx-auto",
					strokeWidth: 1.5
				}),
				/* @__PURE__ */ jsx("h1", {
					className: "font-serif text-2xl sm:text-3xl font-semibold text-[#161615]",
					children: "Terms & Conditions Unavailable"
				}),
				/* @__PURE__ */ jsx("p", {
					className: "text-sm text-[#5A5751] max-w-md mx-auto leading-relaxed",
					children: "The public Terms & Conditions page is currently offline while our editorial team updates this document."
				}),
				/* @__PURE__ */ jsx("div", {
					className: "pt-2",
					children: /* @__PURE__ */ jsxs("button", {
						type: "button",
						onClick: () => onNavigate("home"),
						className: "inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#7A3222] text-white rounded-lg transition-colors cursor-pointer",
						children: [/* @__PURE__ */ jsx(ArrowLeft, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: "Return Home" })]
					})
				})
			]
		})
	});
	return /* @__PURE__ */ jsxs("main", {
		className: "max-w-[960px] mx-auto px-3.5 sm:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "border-b border-[#E5E1D8] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "space-y-2",
					children: [
						/* @__PURE__ */ jsx("p", {
							className: "text-xs font-mono text-[#736E65]",
							children: "h1publishing.com/terms"
						}),
						/* @__PURE__ */ jsx("h1", {
							className: "font-serif text-3xl sm:text-4xl font-semibold text-[#161615] tracking-tight",
							children: termsTitle
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-mono text-[#6B665D] tabular-nums",
							children: [
								/* @__PURE__ */ jsxs("span", {
									className: "inline-flex items-center gap-1.5",
									children: [/* @__PURE__ */ jsx(Calendar, { className: "w-3.5 h-3.5 text-[#B83B28]" }), /* @__PURE__ */ jsxs("span", { children: ["Effective ", storefrontSettings.termsUpdatedDate || "2026-12-15"] })]
								}),
								/* @__PURE__ */ jsx("span", {
									"aria-hidden": "true",
									children: "·"
								}),
								/* @__PURE__ */ jsxs("span", { children: [
									"Version ",
									storefrontSettings.termsVersion || 1,
									".0"
								] }),
								!storefrontSettings.termsEnabled && isAdmin && /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("span", {
									"aria-hidden": "true",
									children: "·"
								}), /* @__PURE__ */ jsxs("span", {
									className: "inline-flex items-center gap-1 text-[#9F3120] font-sans font-medium",
									children: [/* @__PURE__ */ jsx(EyeOff, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Hidden from public visitors" })]
								})] })
							]
						})
					]
				}), isAdmin && /* @__PURE__ */ jsxs("button", {
					type: "button",
					onClick: onEditTermsInAdmin,
					className: "inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer",
					children: [/* @__PURE__ */ jsx(Edit3, { className: "w-4 h-4" }), /* @__PURE__ */ jsx("span", { children: "Edit Terms in Admin" })]
				})]
			}),
			/* @__PURE__ */ jsx("article", {
				className: "bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-10",
				children: /* @__PURE__ */ jsx(MarkdownRenderer, {
					content: storefrontSettings.termsContent,
					onNavigatePath
				})
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[#5A5751]",
				children: [/* @__PURE__ */ jsxs("button", {
					type: "button",
					onClick: () => onNavigate("home"),
					className: "inline-flex items-center gap-1.5 font-medium text-[#161615] hover:text-[#7A3222] transition-colors cursor-pointer",
					children: [/* @__PURE__ */ jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ jsx("span", { children: "Back to h1 Publishing" })]
				}), /* @__PURE__ */ jsxs("div", {
					className: "flex items-center gap-4",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: () => onNavigate("books"),
						className: "hover:text-[#161615] transition-colors cursor-pointer",
						children: "Browse Books"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: () => onNavigate("contact"),
						className: "hover:text-[#161615] transition-colors cursor-pointer",
						children: "Contact & Authors"
					})]
				})]
			})
		]
	});
};
// src/utils/routing.ts
function parseAppUrl(rawUrl) {
	const [rawPathAndQuery, rawHash = ""] = (rawUrl || "/").split("#");
	const trimmed = (rawPathAndQuery.split("?")[0] || "/").replace(/\/+$/, "") || "/";
	const clean = trimmed === "/index.html" ? "/" : trimmed;
	const decodedHash = rawHash.trim() ? safeDecodeUri(rawHash.trim()) : null;
	if (clean === "/books") return {
		view: "books",
		bookSlug: null,
		authorSlug: null,
		focusedNewsId: null
	};
	if (clean.startsWith("/books/")) {
		const slug = safeDecodeUri(clean.slice(7)).trim();
		if (slug) return {
			view: "product",
			bookSlug: slug,
			authorSlug: null,
			focusedNewsId: null
		};
		return {
			view: "books",
			bookSlug: null,
			authorSlug: null,
			focusedNewsId: null
		};
	}
	if (clean === "/contact" || clean === "/authors") return {
		view: "contact",
		bookSlug: null,
		authorSlug: null,
		focusedNewsId: null
	};
	if (clean.startsWith("/contact/")) return {
		view: "contact",
		bookSlug: null,
		authorSlug: safeDecodeUri(clean.slice(9)).trim() || null,
		focusedNewsId: null
	};
	if (clean.startsWith("/authors/")) return {
		view: "contact",
		bookSlug: null,
		authorSlug: safeDecodeUri(clean.slice(9)).trim() || null,
		focusedNewsId: null
	};
	if (clean === "/news") return {
		view: "news",
		bookSlug: null,
		authorSlug: null,
		focusedNewsId: decodedHash
	};
	if (clean === "/about") return {
		view: "about",
		bookSlug: null,
		authorSlug: null,
		focusedNewsId: null
	};
	if (clean === "/terms") return {
		view: "terms",
		bookSlug: null,
		authorSlug: null,
		focusedNewsId: null
	};
	if (clean === "/account") return {
		view: "account",
		bookSlug: null,
		authorSlug: null,
		focusedNewsId: null
	};
	if (clean === "/admin") return {
		view: "admin",
		bookSlug: null,
		authorSlug: null,
		focusedNewsId: null
	};
	return {
		view: "home",
		bookSlug: null,
		authorSlug: null,
		focusedNewsId: null
	};
}
function safeDecodeUri(value) {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}
function findBookBySlug(books, selectedBookSlug) {
	if (!selectedBookSlug) return null;
	const target = selectedBookSlug.toLowerCase();
	return books.find((b) => getBookSlug(b).toLowerCase() === target || slugifyBookTitle(b.title) === target || b.id.toLowerCase() === target) ?? null;
}
// src/utils/analytics.ts
var GTM_CONTAINER_ID = "GTM-5FTGGN96";
function isAdminAnalyticsPath(pathname) {
	if (!pathname) return false;
	const cleanPath = pathname.split(/[?#]/)[0].trim().toLowerCase();
	return cleanPath === "/admin" || cleanPath.startsWith("/admin/");
}
function hasGtmContainerScript() {
	if (typeof document === "undefined") return false;
	const scripts = document.querySelectorAll("script[src]");
	for (let i = 0; i < scripts.length; i++) if ((scripts[i].getAttribute("src") || "").includes(`id=GTM-5FTGGN96`)) return true;
	return false;
}
function ensureGtmInitialized() {
	if (typeof window === "undefined" || typeof document === "undefined") return;
	if (isAdminAnalyticsPath(window.location.pathname)) return;
	window.dataLayer = window.dataLayer || [];
	if (typeof window.gtag !== "function") {
		window.gtag = function gtagProxy(...args) {
			window.dataLayer = window.dataLayer || [];
			window.dataLayer.push(args);
		};
		window.gtag("js", /* @__PURE__ */ new Date());
	}
	if (!hasGtmContainerScript()) {
		window.dataLayer.push({
			"gtm.start": (/* @__PURE__ */ new Date()).getTime(),
			event: "gtm.js"
		});
		const script = document.createElement("script");
		script.async = true;
		script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_CONTAINER_ID}`;
		const firstScript = document.getElementsByTagName("script")[0];
		if (firstScript && firstScript.parentNode) firstScript.parentNode.insertBefore(script, firstScript);
		else document.head.appendChild(script);
	}
}
function trackPageView({ path, title, view, book, authorSlug }) {
	if (typeof window === "undefined") return;
	if (view === "admin" || isAdminAnalyticsPath(path) || isAdminAnalyticsPath(window.location.pathname)) return;
	ensureGtmInitialized();
	window.dataLayer = window.dataLayer || [];
	const payload = {
		event: "page_view",
		page_path: path,
		page_location: window.location.href,
		page_title: title,
		page_type: view
	};
	if (book) {
		payload.book_id = book.id;
		payload.book_slug = getBookSlug(book);
		payload.book_title = book.title;
		payload.book_category = book.category;
	}
	if (authorSlug) payload.author_slug = authorSlug;
	window.dataLayer.push(payload);
}
function trackBookSelect({ book, currentView, sourceSurface, onComplete }) {
	if (typeof window === "undefined") {
		onComplete?.();
		return;
	}
	let done = false;
	const finish = () => {
		if (done) return;
		done = true;
		onComplete?.();
	};
	if (currentView === "admin" || isAdminAnalyticsPath(window.location.pathname)) {
		finish();
		return;
	}
	ensureGtmInitialized();
	window.dataLayer = window.dataLayer || [];
	const timer = onComplete ? window.setTimeout(finish, 140) : void 0;
	window.dataLayer.push({
		event: "select_book",
		item_id: book.id,
		item_name: book.title,
		item_category: book.category,
		author_name: book.author?.trim() || "h1 Editorial",
		source_surface: sourceSurface || currentView,
		...onComplete ? {
			eventCallback: () => {
				if (timer !== void 0) window.clearTimeout(timer);
				finish();
			},
			eventTimeout: 120
		} : {}
	});
}
// src/App.tsx
function pushAppUrl(path) {
	if (typeof window === "undefined") return;
	const [rawPath, hashPart] = path.split("#");
	const normalizedPath = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath || "/";
	const nextUrl = hashPart ? `${normalizedPath}#${hashPart}` : normalizedPath;
	if (`${window.location.pathname}${window.location.hash}` !== nextUrl) window.history.pushState({}, "", nextUrl);
}
function App({ initialPath, initialData } = {}) {
	const initialRoute = useMemo(() => parseAppUrl(initialPath ?? (typeof window !== "undefined" ? `${window.location.pathname}${window.location.hash}` : "/")), [initialPath]);
	const [view, setView] = useState(initialRoute.view);
	const [selectedBookSlug, setSelectedBookSlug] = useState(initialRoute.bookSlug);
	const [selectedAuthorSlug, setSelectedAuthorSlug] = useState(initialRoute.authorSlug);
	const [focusedNewsId, setFocusedNewsId] = useState(initialRoute.focusedNewsId);
	const [homeShowcaseIndex, setHomeShowcaseIndex] = useState(0);
	const [currentUser, setCurrentUser] = useState(null);
	const [userAccount, setUserAccount] = useState(null);
	const [authLoading, setAuthLoading] = useState(true);
	const [isAdmin, setIsAdmin] = useState(false);
	const signInPendingRef = useRef(null);
	const [cloudProducts, setCloudProducts] = useState(() => initialData?.products ?? []);
	const [hasCloudProducts, setHasCloudProducts] = useState(() => Boolean(initialData?.hasCloudProducts));
	const [catalogLoading, setCatalogLoading] = useState(() => initialData ? false : true);
	const [cloudNews, setCloudNews] = useState(() => initialData?.news ?? []);
	const [hasCloudNews, setHasCloudNews] = useState(() => Boolean(initialData?.hasCloudNews));
	const [newsLoading, setNewsLoading] = useState(() => initialData ? false : true);
	const [adminInitialTab, setAdminInitialTab] = useState("catalog");
	const [storefrontSettings, setStorefrontSettings] = useState(() => initialData?.settings ?? DEFAULT_STOREFRONT_SETTINGS);
	const [settingsLoaded, setSettingsLoaded] = useState(() => Boolean(initialData?.settingsLoaded));
	const storefrontSettingsRef = useRef(initialData?.settings ?? DEFAULT_STOREFRONT_SETTINGS);
	const settingsLoadedRef = useRef(Boolean(initialData?.settingsLoaded));
	const settingsPromiseRef = useRef(null);
	const hasHydratedProductsRef = useRef(Boolean(initialData?.hasCloudProducts));
	const hasHydratedNewsRef = useRef(Boolean(initialData?.hasCloudNews));
	const lastTrackedPathRef = useRef(null);
	const loadStorefrontSettingsOnce = useCallback(() => {
		if (!settingsPromiseRef.current) settingsPromiseRef.current = fetchStorefrontSettings().then((loaded) => {
			storefrontSettingsRef.current = loaded;
			settingsLoadedRef.current = true;
			setStorefrontSettings(loaded);
			setSettingsLoaded(true);
			return loaded;
		});
		return settingsPromiseRef.current;
	}, []);
	useEffect(() => {
		storefrontSettingsRef.current = storefrontSettings;
	}, [storefrontSettings]);
	useEffect(() => {
		const handlePopState = () => {
			const parsed = parseAppUrl(`${window.location.pathname}${window.location.hash}`);
			setView(parsed.view);
			setSelectedBookSlug(parsed.bookSlug);
			setSelectedAuthorSlug(parsed.authorSlug);
			setFocusedNewsId(parsed.focusedNewsId);
			window.scrollTo({
				top: 0,
				behavior: "smooth"
			});
		};
		window.addEventListener("popstate", handlePopState);
		return () => window.removeEventListener("popstate", handlePopState);
	}, []);
	useEffect(() => {
		let active = true;
		const unsub = onAuthStateChanged(auth, async (user) => {
			if (!active) return;
			setCurrentUser(user);
			if (user) try {
				const [adminFlag, activeSettings] = await Promise.all([checkIsAdmin(user.uid, user.email, user.emailVerified), settingsLoadedRef.current ? Promise.resolve(storefrontSettingsRef.current) : loadStorefrontSettingsOnce()]);
				const syncedAccount = await syncUserAccountFromGoogle(user, { skipAutoCreateIfMissing: !adminFlag && activeSettings.termsRequiredForNewUsers });
				if (!active) return;
				setIsAdmin(adminFlag);
				setUserAccount(syncedAccount);
			} catch {
				if (!active) return;
				setUserAccount(null);
				setIsAdmin(false);
			}
			else {
				setUserAccount(null);
				setIsAdmin(false);
			}
			if (active) setAuthLoading(false);
		});
		return () => {
			active = false;
			unsub();
		};
	}, [loadStorefrontSettingsOnce]);
	useEffect(() => {
		if (!authLoading && view === "admin" && !isAdmin) {
			setView("home");
			pushAppUrl("/");
		}
	}, [
		authLoading,
		view,
		isAdmin
	]);
	const loadCatalog = useCallback(async () => {
		if (!hasHydratedProductsRef.current) setCatalogLoading(true);
		try {
			const items = isAdmin ? await fetchAllProductsAdmin() : await fetchPublicProducts();
			if (items.length > 0) {
				hasHydratedProductsRef.current = true;
				setCloudProducts(items);
				setHasCloudProducts(true);
			} else {
				hasHydratedProductsRef.current = false;
				setCloudProducts([]);
				setHasCloudProducts(false);
			}
		} catch (err) {
			console.error("Failed to fetch catalog:", err);
			if (!hasHydratedProductsRef.current) {
				setCloudProducts([]);
				setHasCloudProducts(false);
			}
		} finally {
			setCatalogLoading(false);
		}
	}, [isAdmin]);
	const loadNews = useCallback(async () => {
		if (!hasHydratedNewsRef.current) setNewsLoading(true);
		try {
			const items = isAdmin ? await fetchAllNewsAdmin() : await fetchPublicNews();
			if (items.length > 0) {
				hasHydratedNewsRef.current = true;
				setCloudNews(items);
				setHasCloudNews(true);
			} else {
				hasHydratedNewsRef.current = false;
				setCloudNews([]);
				setHasCloudNews(false);
			}
		} catch (err) {
			console.error("Failed to fetch news:", err);
			if (!hasHydratedNewsRef.current) {
				setCloudNews([]);
				setHasCloudNews(false);
			}
		} finally {
			setNewsLoading(false);
		}
	}, [isAdmin]);
	useEffect(() => {
		if (!authLoading) {
			loadCatalog();
			loadNews();
		}
	}, [
		authLoading,
		loadCatalog,
		loadNews
	]);
	useEffect(() => {
		loadStorefrontSettingsOnce();
	}, [loadStorefrontSettingsOnce]);
	const effectiveCatalog = useMemo(() => {
		return hasCloudProducts ? cloudProducts : STARTER_CATALOG;
	}, [hasCloudProducts, cloudProducts]);
	const activeStorefrontBooks = useMemo(() => {
		return effectiveCatalog.filter((b) => b.isActive);
	}, [effectiveCatalog]);
	const effectiveNews = useMemo(() => {
		return hasCloudNews ? cloudNews : STARTER_NEWS;
	}, [hasCloudNews, cloudNews]);
	const publicNewsPosts = useMemo(() => {
		return effectiveNews.filter((post) => post.isPublished);
	}, [effectiveNews]);
	const groupedByCategory = useMemo(() => {
		const groups = /* @__PURE__ */ new Map();
		for (const book of activeStorefrontBooks) {
			const rawCat = (book.category || "").trim() || "Uncategorized";
			const key = rawCat.toLowerCase();
			const existing = groups.get(key);
			if (existing) existing.books.push(book);
			else groups.set(key, {
				label: rawCat,
				books: [book]
			});
		}
		const entries = Array.from(groups.values()).map((g) => [g.label, g.books]);
		const configuredOrder = storefrontSettings.homeCategoryOrder || [];
		if (configuredOrder.length === 0) return entries;
		const orderIndex = /* @__PURE__ */ new Map();
		configuredOrder.forEach((cat, idx) => {
			const normalized = cat.trim().toLowerCase();
			if (normalized && !orderIndex.has(normalized)) orderIndex.set(normalized, idx);
		});
		return entries.sort(([catA], [catB]) => {
			const idxA = orderIndex.get(catA.trim().toLowerCase());
			const idxB = orderIndex.get(catB.trim().toLowerCase());
			if (idxA !== void 0 && idxB !== void 0) return idxA - idxB;
			if (idxA !== void 0) return -1;
			if (idxB !== void 0) return 1;
			return 0;
		});
	}, [activeStorefrontBooks, storefrontSettings.homeCategoryOrder]);
	const homeNewsletterData = useMemo(() => {
		if (!settingsLoaded || !storefrontSettings.homeNewsletterEnabled) return null;
		const targetId = storefrontSettings.homeNewsletterNewsId?.trim();
		const matchedPost = targetId ? publicNewsPosts.find((p) => p.id === targetId) ?? publicNewsPosts[0] ?? null : publicNewsPosts[0] ?? null;
		const eyebrow = storefrontSettings.homeNewsletterEyebrow.trim() || "Press Dispatch";
		const title = storefrontSettings.homeNewsletterTitle.trim() || matchedPost?.title || "";
		const description = storefrontSettings.homeNewsletterDescription.trim() || matchedPost?.summary?.trim() || "";
		const ctaLabel = storefrontSettings.homeNewsletterCtaLabel.trim() || "Read Dispatch";
		if (!title && !matchedPost) return null;
		return {
			eyebrow,
			title,
			description,
			ctaLabel,
			publishedDate: matchedPost?.publishedDate || "",
			postId: matchedPost?.id,
			position: storefrontSettings.homeNewsletterPosition === "bottom" ? "bottom" : "top"
		};
	}, [
		settingsLoaded,
		storefrontSettings,
		publicNewsPosts
	]);
	const selectedBook = useMemo(() => {
		if (!selectedBookSlug) return null;
		return findBookBySlug(effectiveCatalog, selectedBookSlug);
	}, [selectedBookSlug, effectiveCatalog]);
	const relatedBooks = useMemo(() => {
		if (!selectedBook) return [];
		return activeStorefrontBooks.filter((b) => b.category === selectedBook.category && b.id !== selectedBook.id);
	}, [selectedBook, activeStorefrontBooks]);
	const featuredShowcaseBooks = useMemo(() => {
		const configuredIds = storefrontSettings.carouselBookIds || [];
		if (configuredIds.length > 0) {
			const picked = configuredIds.map((id) => activeStorefrontBooks.find((b) => b.id === id)).filter((b) => Boolean(b));
			if (picked.length > 0) return picked;
		}
		return activeStorefrontBooks;
	}, [activeStorefrontBooks, storefrontSettings.carouselBookIds]);
	const safeHomeShowcaseIndex = featuredShowcaseBooks.length > 0 ? Math.min(homeShowcaseIndex, featuredShowcaseBooks.length - 1) : 0;
	const activeHomeHeroBook = featuredShowcaseBooks[safeHomeShowcaseIndex] ?? null;
	useEffect(() => {
		applyRouteSeo({
			view,
			selectedBook,
			selectedAuthorSlug,
			books: activeStorefrontBooks
		});
		if (typeof window === "undefined") return;
		const rawPath = window.location.pathname || "/";
		const normalizedPath = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : "/";
		if (lastTrackedPathRef.current === null) {
			lastTrackedPathRef.current = view === "admin" ? "/admin" : normalizedPath;
			return;
		}
		if (view === "admin" || normalizedPath === "/admin" || normalizedPath.startsWith("/admin/")) {
			lastTrackedPathRef.current = "/admin";
			return;
		}
		if (normalizedPath !== lastTrackedPathRef.current) {
			lastTrackedPathRef.current = normalizedPath;
			trackPageView({
				path: normalizedPath,
				title: document.title,
				view,
				book: selectedBook,
				authorSlug: selectedAuthorSlug
			});
		}
	}, [
		view,
		selectedBook,
		selectedAuthorSlug,
		activeStorefrontBooks
	]);
	const handleNavigate = (nextView) => {
		if (nextView === "admin" && !isAdmin) {
			const fallbackView = currentUser ? "home" : "account";
			setView(fallbackView);
			pushAppUrl(fallbackView === "account" ? "/account" : "/");
			window.scrollTo({
				top: 0,
				behavior: "smooth"
			});
			return;
		}
		if (nextView === "admin") setAdminInitialTab("catalog");
		const resolvedView = nextView === "authors" || nextView === "author" ? "contact" : nextView;
		if (resolvedView === "contact") setSelectedAuthorSlug(null);
		setFocusedNewsId(null);
		setView(resolvedView);
		if (resolvedView === "home") pushAppUrl("/");
		else if (resolvedView === "books") pushAppUrl("/books");
		else if (resolvedView === "contact") pushAppUrl("/contact");
		else if (resolvedView === "news") pushAppUrl("/news");
		else if (resolvedView === "about") pushAppUrl("/about");
		else if (resolvedView === "terms") pushAppUrl("/terms");
		else if (resolvedView === "account") pushAppUrl("/account");
		else if (resolvedView === "admin") pushAppUrl("/admin");
		window.scrollTo({
			top: 0,
			behavior: "smooth"
		});
	};
	const handleNavigatePath = (rawPath) => {
		const parsed = parseAppUrl(rawPath);
		if (parsed.view === "admin" && !isAdmin) {
			handleNavigate("account");
			return;
		}
		setSelectedBookSlug(parsed.bookSlug);
		setSelectedAuthorSlug(parsed.authorSlug);
		setFocusedNewsId(parsed.focusedNewsId);
		setView(parsed.view);
		pushAppUrl(rawPath.startsWith("/") ? rawPath : `/${rawPath}`);
		if (!(parsed.view === "news" && parsed.focusedNewsId)) window.scrollTo({
			top: 0,
			behavior: "smooth"
		});
	};
	const handleOpenNewsletterNews = (postId) => {
		setFocusedNewsId(postId || null);
		setView("news");
		pushAppUrl(postId ? `/news#${encodeURIComponent(postId)}` : "/news");
		if (!postId) window.scrollTo({
			top: 0,
			behavior: "smooth"
		});
	};
	const handleEditNewsInAdmin = () => {
		if (!isAdmin) return;
		setAdminInitialTab("news");
		setView("admin");
		pushAppUrl("/admin");
		window.scrollTo({
			top: 0,
			behavior: "smooth"
		});
	};
	const handleEditTermsInAdmin = () => {
		if (!isAdmin) return;
		setAdminInitialTab("terms");
		setView("admin");
		pushAppUrl("/admin");
		window.scrollTo({
			top: 0,
			behavior: "smooth"
		});
	};
	const handleSelectBook = (book, scrollToDetails = false, sourceSurface, event) => {
		const slug = getBookSlug(book);
		const targetUrl = scrollToDetails ? `/books/${slug}#book-details` : `/books/${slug}`;
		if (Boolean(event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0))) {
			trackBookSelect({
				book,
				currentView: view,
				sourceSurface
			});
			return;
		}
		if (event) event.preventDefault();
		if (typeof window !== "undefined") {
			trackBookSelect({
				book,
				currentView: view,
				sourceSurface,
				onComplete: () => {
					window.location.assign(targetUrl);
				}
			});
			return;
		}
		setSelectedBookSlug(slug);
		setView("product");
		pushAppUrl(`/books/${slug}`);
	};
	const handleMeetAuthor = (book) => {
		const slug = slugifyAuthorName(book.author?.trim() || "h1 Editorial");
		setSelectedAuthorSlug(slug);
		setView("contact");
		pushAppUrl(`/contact/${slug}`);
		window.scrollTo({
			top: 0,
			behavior: "smooth"
		});
	};
	const handleSelectAuthorName = (authorName) => {
		const slug = slugifyAuthorName(authorName);
		setSelectedAuthorSlug(slug);
		setView("contact");
		pushAppUrl(`/contact/${slug}`);
		window.scrollTo({
			top: 0,
			behavior: "smooth"
		});
	};
	const handleSignInGoogle = async () => {
		if (signInPendingRef.current) return signInPendingRef.current;
		const runSignIn = (async () => {
			try {
				return (await signInWithPopup(auth, googleProvider)).user;
			} catch (err) {
				const code = typeof err === "object" && err !== null && "code" in err ? String(err.code) : "";
				if (code === "auth/cancelled-popup-request" || code === "auth/popup-closed-by-user") return null;
				throw err;
			} finally {
				signInPendingRef.current = null;
			}
		})();
		signInPendingRef.current = runSignIn;
		return runSignIn;
	};
	const handleSignOut = async () => {
		await signOut(auth);
		setUserAccount(null);
		setIsAdmin(false);
		if (view === "admin") handleNavigate("home");
	};
	const handleSeedCatalog = async () => {
		await seedStarterCatalogToFirestore(STARTER_CATALOG);
		await loadCatalog();
	};
	const handleSeedNews = async () => {
		await seedStarterNewsToFirestore(STARTER_NEWS);
		await loadNews();
	};
	const showTermsAcceptanceModal = Boolean(!authLoading && settingsLoaded && currentUser && currentUser.emailVerified && !isAdmin && storefrontSettings.termsRequiredForNewUsers && (!userAccount?.termsAccepted || (userAccount.termsAcceptedVersion ?? 0) < (storefrontSettings.termsVersion || 1)));
	return /* @__PURE__ */ jsx(ErrorBoundary, { children: /* @__PURE__ */ jsxs("div", {
		className: "min-h-screen flex flex-col bg-[#FAFAF8] text-[#161615]",
		children: [
			/* @__PURE__ */ jsx(Navbar, {
				currentView: view,
				currentUser,
				userAccount,
				isAdmin,
				overlayHero: view === "product" && Boolean(selectedBook),
				onNavigate: handleNavigate
			}),
			view === "home" && /* @__PURE__ */ jsxs("main", {
				className: "flex-1",
				children: [
					activeHomeHeroBook && /* @__PURE__ */ jsx("div", {
						className: "max-w-[1280px] mx-auto px-3.5 sm:px-8 pt-4 sm:pt-6 pb-2 sm:pb-4",
						children: /* @__PURE__ */ jsx(BookCoverHero, {
							book: activeHomeHeroBook,
							storefrontSettings,
							showcaseBooks: featuredShowcaseBooks,
							activeShowcaseIndex: safeHomeShowcaseIndex,
							onSelectShowcaseIndex: setHomeShowcaseIndex,
							primaryActionMode: "open-book",
							variant: "carousel",
							onExploreBook: (book, e) => handleSelectBook(book, false, "hero_carousel", e),
							onMeetAuthor: handleMeetAuthor,
							onMorePublications: () => handleNavigate("books")
						})
					}),
					homeNewsletterData && homeNewsletterData.position === "top" && /* @__PURE__ */ jsx("section", {
						"aria-label": homeNewsletterData.eyebrow,
						className: "max-w-[1280px] mx-auto px-3.5 sm:px-8 pt-6 sm:pt-8",
						children: /* @__PURE__ */ jsxs("div", {
							className: "bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl px-5 py-4 sm:px-7 sm:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "space-y-1.5 min-w-0",
								children: [
									/* @__PURE__ */ jsxs("div", {
										className: "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#7A3222]",
										children: [
											/* @__PURE__ */ jsx(Newspaper, {
												className: "w-3.5 h-3.5 shrink-0",
												strokeWidth: 1.75
											}),
											/* @__PURE__ */ jsx("span", { children: homeNewsletterData.eyebrow }),
											homeNewsletterData.publishedDate && /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("span", {
												className: "text-[#8A8479]",
												children: "·"
											}), /* @__PURE__ */ jsx("time", {
												dateTime: homeNewsletterData.publishedDate,
												className: "text-[#6B665D] tabular-nums",
												children: homeNewsletterData.publishedDate
											})] })
										]
									}),
									/* @__PURE__ */ jsx("h2", {
										className: "font-serif text-lg sm:text-xl font-semibold text-[#161615] leading-snug",
										children: homeNewsletterData.title
									}),
									homeNewsletterData.description && /* @__PURE__ */ jsx("p", {
										className: "text-xs sm:text-sm text-[#5A5751] leading-relaxed line-clamp-2 max-w-3xl",
										children: homeNewsletterData.description
									})
								]
							}), /* @__PURE__ */ jsxs("button", {
								type: "button",
								onClick: () => handleOpenNewsletterNews(homeNewsletterData.postId),
								className: "inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#7A3222] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-center cursor-pointer",
								children: [/* @__PURE__ */ jsx("span", { children: homeNewsletterData.ctaLabel }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-4 h-4 shrink-0" })]
							})]
						})
					}),
					/* @__PURE__ */ jsx("div", {
						className: `max-w-[1280px] mx-auto px-3.5 sm:px-8 pt-4 sm:pt-6 ${homeNewsletterData && homeNewsletterData.position === "bottom" ? "pb-6 sm:pb-8" : "pb-10 sm:pb-14"}`,
						children: catalogLoading ? /* @__PURE__ */ jsx("div", {
							className: "py-16 text-center text-sm text-[#6B665D]",
							children: "Loading h1 Publishing archive..."
						}) : groupedByCategory.length === 0 ? /* @__PURE__ */ jsxs("div", {
							className: "py-16 text-center space-y-2 border-t border-[#E5E1D8] mt-4",
							children: [/* @__PURE__ */ jsx("h2", {
								className: "font-serif text-2xl font-semibold text-[#161615]",
								children: "No publications released yet"
							}), /* @__PURE__ */ jsx("p", {
								className: "text-sm text-[#6B665D]",
								children: "Check back soon for upcoming h1 Publishing monographs."
							})]
						}) : groupedByCategory.map(([catName, catBooks]) => /* @__PURE__ */ jsx(CategoryCarousel, {
							category: catName,
							books: catBooks,
							onSelectBook: (book, e) => handleSelectBook(book, false, "category_carousel", e)
						}, catName))
					}),
					homeNewsletterData && homeNewsletterData.position === "bottom" && /* @__PURE__ */ jsx("section", {
						"aria-label": homeNewsletterData.eyebrow,
						className: "max-w-[1280px] mx-auto px-3.5 sm:px-8 pb-10 sm:pb-14",
						children: /* @__PURE__ */ jsxs("div", {
							className: "bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl px-5 py-4 sm:px-7 sm:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "space-y-1.5 min-w-0",
								children: [
									/* @__PURE__ */ jsxs("div", {
										className: "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#7A3222]",
										children: [
											/* @__PURE__ */ jsx(Newspaper, {
												className: "w-3.5 h-3.5 shrink-0",
												strokeWidth: 1.75
											}),
											/* @__PURE__ */ jsx("span", { children: homeNewsletterData.eyebrow }),
											homeNewsletterData.publishedDate && /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("span", {
												className: "text-[#8A8479]",
												children: "·"
											}), /* @__PURE__ */ jsx("time", {
												dateTime: homeNewsletterData.publishedDate,
												className: "text-[#6B665D] tabular-nums",
												children: homeNewsletterData.publishedDate
											})] })
										]
									}),
									/* @__PURE__ */ jsx("h2", {
										className: "font-serif text-lg sm:text-xl font-semibold text-[#161615] leading-snug",
										children: homeNewsletterData.title
									}),
									homeNewsletterData.description && /* @__PURE__ */ jsx("p", {
										className: "text-xs sm:text-sm text-[#5A5751] leading-relaxed line-clamp-2 max-w-3xl",
										children: homeNewsletterData.description
									})
								]
							}), /* @__PURE__ */ jsxs("button", {
								type: "button",
								onClick: () => handleOpenNewsletterNews(homeNewsletterData.postId),
								className: "inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#7A3222] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-center cursor-pointer",
								children: [/* @__PURE__ */ jsx("span", { children: homeNewsletterData.ctaLabel }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-4 h-4 shrink-0" })]
							})]
						})
					})
				]
			}),
			view === "books" && /* @__PURE__ */ jsx("div", {
				className: "flex-1",
				children: /* @__PURE__ */ jsx(BooksIndexPage, {
					books: activeStorefrontBooks,
					loading: catalogLoading,
					onSelectBook: (book, e) => handleSelectBook(book, false, "books_index", e)
				})
			}),
			(view === "contact" || view === "authors" || view === "author") && /* @__PURE__ */ jsx("div", {
				className: "flex-1",
				children: /* @__PURE__ */ jsx(AuthorsPage, {
					books: activeStorefrontBooks,
					selectedAuthorSlug,
					storefrontSettings,
					onSelectAuthor: handleSelectAuthorName,
					onBackToAuthors: () => handleNavigate("contact"),
					onSelectBook: (book, e) => handleSelectBook(book, false, "author_profile", e),
					onNavigate: handleNavigate
				})
			}),
			view === "news" && /* @__PURE__ */ jsx("div", {
				className: "flex-1",
				children: /* @__PURE__ */ jsx(NewsPage, {
					posts: publicNewsPosts,
					loading: newsLoading,
					isAdmin,
					focusedPostId: focusedNewsId,
					onEditNewsInAdmin: handleEditNewsInAdmin,
					onNavigatePath: handleNavigatePath
				})
			}),
			view === "about" && /* @__PURE__ */ jsx("div", {
				className: "flex-1",
				children: /* @__PURE__ */ jsx(AboutPage, {
					storefrontSettings,
					onNavigate: handleNavigate
				})
			}),
			view === "terms" && /* @__PURE__ */ jsx("div", {
				className: "flex-1",
				children: /* @__PURE__ */ jsx(TermsPage, {
					storefrontSettings,
					isAdmin,
					onEditTermsInAdmin: handleEditTermsInAdmin,
					onNavigate: handleNavigate,
					onNavigatePath: handleNavigatePath
				})
			}),
			view === "product" && selectedBook && /* @__PURE__ */ jsx("div", {
				className: "flex-1",
				children: /* @__PURE__ */ jsx(ProductPage, {
					product: selectedBook,
					relatedBooks,
					storefrontSettings,
					onMorePublications: () => handleNavigate("books"),
					onMeetAuthor: handleMeetAuthor,
					onSelectBook: (book, e) => handleSelectBook(book, false, "related_books", e)
				})
			}),
			view === "product" && !selectedBook && /* @__PURE__ */ jsx("main", {
				className: "flex-1 max-w-[1280px] mx-auto px-4 sm:px-8 py-20 text-center space-y-4",
				children: catalogLoading ? /* @__PURE__ */ jsx("p", {
					className: "text-sm text-[#6B665D]",
					children: "Loading edition details..."
				}) : /* @__PURE__ */ jsxs("div", {
					className: "max-w-md mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-4",
					children: [
						/* @__PURE__ */ jsx("h1", {
							className: "font-serif text-2xl font-semibold text-[#161615]",
							children: "Edition Not Found"
						}),
						/* @__PURE__ */ jsx("p", {
							className: "text-sm text-[#5A5751]",
							children: "This publication may have moved or is not currently listed in the active catalog."
						}),
						/* @__PURE__ */ jsxs("button", {
							type: "button",
							onClick: () => handleNavigate("books"),
							className: "inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors cursor-pointer",
							children: [/* @__PURE__ */ jsx("span", { children: "Browse All Publications" }), /* @__PURE__ */ jsx(ArrowRight, { className: "w-4 h-4" })]
						})
					]
				})
			}),
			view === "account" && /* @__PURE__ */ jsx("div", {
				className: "flex-1",
				children: /* @__PURE__ */ jsx(AccountPage, {
					currentUser,
					userAccount,
					isAdmin,
					authLoading,
					onSignInGoogle: handleSignInGoogle,
					onSignOut: handleSignOut,
					onAccountUpdated: (updated) => setUserAccount(updated),
					onNavigate: (v) => handleNavigate(v)
				})
			}),
			view === "admin" && isAdmin && /* @__PURE__ */ jsx("div", {
				className: "flex-1",
				children: /* @__PURE__ */ jsx(AdminPortal, {
					currentUser,
					isAdmin,
					authLoading,
					products: effectiveCatalog,
					hasCloudProducts,
					newsPosts: effectiveNews,
					hasCloudNews,
					storefrontSettings,
					initialTab: adminInitialTab,
					onSignInGoogle: handleSignInGoogle,
					onSignOut: handleSignOut,
					onRefreshCatalog: loadCatalog,
					onSeedCatalog: handleSeedCatalog,
					onRefreshNews: loadNews,
					onSeedNews: handleSeedNews,
					onSettingsUpdated: setStorefrontSettings
				})
			}),
			/* @__PURE__ */ jsx("footer", {
				id: "contact",
				className: "border-t border-[#E5E1D8] bg-[#F3F1EC] mt-auto",
				children: /* @__PURE__ */ jsx("div", {
					className: "max-w-[1280px] mx-auto px-3.5 sm:px-8 py-7 sm:py-9 space-y-5",
					children: (() => {
						const footerTitle = storefrontSettings.footerBrandTitle.trim();
						const footerTagline = storefrontSettings.footerTagline.trim();
						const showFooterNav = storefrontSettings.footerShowNav && storefrontSettings.footerNavLinks.length > 0;
						const showColumns = storefrontSettings.footerShowColumns && storefrontSettings.footerColumns.length > 0;
						const colCount = storefrontSettings.footerColumns.length;
						const colsGridClass = colCount === 1 ? "grid-cols-1" : colCount === 2 ? "grid-cols-1 md:grid-cols-2" : colCount >= 4 ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-4" : "grid-cols-1 md:grid-cols-3";
						const showBottomRow = storefrontSettings.footerShowSocial || Boolean(storefrontSettings.footerCopyright.trim());
						const copyrightYear = initialData?.ssrYear ?? (/* @__PURE__ */ new Date()).getFullYear();
						const copyrightText = storefrontSettings.footerCopyright.replace(/\{year\}/gi, String(copyrightYear)).trim();
						return /* @__PURE__ */ jsxs(Fragment, { children: [
							(footerTitle || footerTagline || showFooterNav) && /* @__PURE__ */ jsxs("div", {
								className: `flex flex-col md:flex-row md:items-center justify-between gap-4 ${showColumns || showBottomRow ? "pb-5 border-b border-[#E5E1D8]" : ""}`,
								children: [(footerTitle || footerTagline) && /* @__PURE__ */ jsxs("div", {
									className: "flex flex-wrap items-baseline gap-x-3 gap-y-1",
									children: [footerTitle && /* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: () => handleNavigate("home"),
										className: "font-serif text-lg font-semibold text-[#161615] hover:text-[#7A3222] transition-colors cursor-pointer",
										children: footerTitle
									}), footerTagline && /* @__PURE__ */ jsx("span", {
										className: "text-xs text-[#6B665D]",
										children: footerTagline
									})]
								}), showFooterNav && /* @__PURE__ */ jsx("nav", {
									"aria-label": "Footer navigation",
									className: "flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#45423D]",
									children: storefrontSettings.footerNavLinks.map((link, idx) => {
										const target = link.target.trim();
										if (target === "home" || target === "books" || target === "news" || target === "about" || target === "contact" || target === "terms") return /* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => handleNavigate(target),
											className: "hover:text-[#161615] transition-colors cursor-pointer",
											children: link.label
										}, `${link.label}-${idx}`);
										if (target === "authors") return /* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => {
												handleNavigate("contact");
												window.setTimeout(() => {
													const el = document.getElementById("authors");
													if (el) el.scrollIntoView({
														behavior: "smooth",
														block: "start"
													});
												}, 90);
											},
											className: "hover:text-[#161615] transition-colors cursor-pointer",
											children: link.label
										}, `${link.label}-${idx}`);
										const safeLink = sanitizeHrefTarget(target, {
											allowInternalPaths: true,
											allowMailto: true
										});
										if (!safeLink) return null;
										if (safeLink.isInternal) return /* @__PURE__ */ jsx("a", {
											href: safeLink.href,
											onClick: (e) => {
												e.preventDefault();
												handleNavigatePath(safeLink.href);
											},
											className: "hover:text-[#161615] transition-colors",
											children: link.label
										}, `${link.label}-${idx}`);
										const isExternal = /^https?:\/\//i.test(safeLink.href);
										return /* @__PURE__ */ jsx("a", {
											href: safeLink.href,
											target: isExternal ? "_blank" : void 0,
											rel: isExternal ? "noopener noreferrer" : void 0,
											className: "hover:text-[#161615] transition-colors",
											children: link.label
										}, `${link.label}-${idx}`);
									})
								})]
							}),
							showColumns && /* @__PURE__ */ jsx("div", {
								className: `grid ${colsGridClass} gap-4 ${showBottomRow ? "py-4 border-b border-[#E5E1D8]" : "pt-1"} text-xs leading-relaxed text-[#5A5751]`,
								children: storefrontSettings.footerColumns.map((col, idx) => /* @__PURE__ */ jsxs("div", {
									className: "space-y-1",
									children: [col.heading.trim() && /* @__PURE__ */ jsx("p", {
										className: "font-semibold uppercase tracking-[0.12em] text-[#736E65] text-[10px]",
										children: col.heading.trim()
									}), col.body.trim() && /* @__PURE__ */ jsx("p", { children: col.body.trim() })]
								}, `footer-col-${idx}`))
							}),
							showBottomRow && /* @__PURE__ */ jsxs("div", {
								className: "flex flex-col md:flex-row items-start md:items-center justify-between gap-4",
								children: [storefrontSettings.footerShowSocial ? /* @__PURE__ */ jsxs("div", {
									className: "flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-[#5A5751]",
									children: [/* @__PURE__ */ jsx(SocialLinksRow, { settings: storefrontSettings }), (() => {
										const safeEmail = sanitizeContactEmail(storefrontSettings.contactEmail);
										if (!safeEmail) return null;
										return /* @__PURE__ */ jsxs("a", {
											href: `mailto:${safeEmail}`,
											"aria-label": "Email h1 Publishing",
											className: "inline-flex items-center gap-1.5 hover:text-[#161615] transition-colors",
											children: [/* @__PURE__ */ jsx(Mail, {
												className: "w-4 h-4",
												strokeWidth: 1.75
											}), /* @__PURE__ */ jsx("span", { children: safeEmail })]
										});
									})()]
								}) : /* @__PURE__ */ jsx("div", {}), copyrightText && /* @__PURE__ */ jsx("span", {
									className: "text-xs text-[#8A8479]",
									children: copyrightText
								})]
							})
						] });
					})()
				})
			}),
			currentUser && /* @__PURE__ */ jsx(TermsAcceptanceModal, {
				open: showTermsAcceptanceModal,
				user: currentUser,
				userAccount,
				storefrontSettings,
				onAccepted: (updated) => setUserAccount(updated),
				onDeclineSignOut: handleSignOut
			})
		]
	}) });
}
// src/entry-server.tsx
async function getMediaAsset(mediaId) {
	return fetchMediaAssetRest(mediaId);
}
async function renderRequest(url, origin) {
	const initialData = await fetchSsrStorefrontData();
	const parsed = parseAppUrl(url);
	const effectiveCatalog = initialData.hasCloudProducts ? initialData.products : STARTER_CATALOG;
	const activeBooks = effectiveCatalog.filter((b) => b.isActive);
	const selectedBook = findBookBySlug(effectiveCatalog, parsed.bookSlug);
	const seo = buildRouteSeo({
		view: parsed.view,
		selectedBook,
		selectedAuthorSlug: parsed.authorSlug,
		books: activeBooks,
		pathname: url,
		origin
	});
	return {
		appHtml: renderToString(/* @__PURE__ */ jsx(App, {
			initialPath: url,
			initialData
		})),
		seoTagsHtml: renderSeoHeadTags(seo),
		initialData
	};
}
export { getMediaAsset, renderRequest };
