import rawSiteInfo from "../../public/0user.yaml";

export interface ContactLink {
    label: string;
    text: string;
    href: string;
    target?: string;
    rel?: string;
}

export interface DownloadItem {
    label: string;
    text: string;
    href: string;
    filename?: string;
}

export interface ExperienceItem {
    role: string;
    company?: string;
    location?: string;
    period: string;
    description: string[];
}

export interface EducationItem {
    degree: string;
    institution: string;
    period: string;
    details?: string[];
}

export interface SkillCategory {
    category: string;
    items: string[];
}

export interface ResumeData {
    name: string;
    role: string;
    bio: string;
    downloads: {
        cv: DownloadItem;
        pgp: DownloadItem;
        md5: DownloadItem;
    };
    pgpFingerprint?: string;
    md5Fingerprint?: string;
    experience: ExperienceItem[];
    skills: SkillCategory[];
    education?: EducationItem[];
    certifications?: string[];
}

export interface SiteMeta {
    name: string;
    url: string;
    title: string;
    description: string;
    locale?: string;
    ogImage?: string;
}

export interface HomeContent {
    bio: string;
    note?: string;
}

export interface SpotifyConfig {
    enabled?: boolean;
    endpoint?: string;
}

export interface SiteInfo {
    name: string;
    role: string;
    site: SiteMeta;
    contacts: ContactLink[];
    resume: ResumeData;
    home: HomeContent;
    spotify?: SpotifyConfig;
}

export const info: SiteInfo = rawSiteInfo as SiteInfo;

export const contacts = info.contacts;
export const resume = info.resume;

export default info;