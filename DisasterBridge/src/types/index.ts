export type DisasterType = 'Earthquake' | 'Flood' | 'Tsunami' | 'Fire' | 'Other';
export type UrgencyLevel = 1 | 2 | 3 | 4 | 5;
export type ReportStatus = 'Pending' | 'Dispatched' | 'Rescued' | 'Closed';

export interface CrisisReport {
    id: string;
    type: DisasterType;
    people_count: number;
    urgency: number;
    external_risk: number;
    report_density: number;
    confidence_score: number;
    details: string;
    injury_detected: boolean;
    severity_score: number;
    latitude: number;
    longitude: number;
    region: string;
    status: ReportStatus;
    assigned_resource: string | null;
    created_at: string;
}

export interface Resource {
    id: string;
    name: string;
    type: 'boat' | 'ambulance' | 'shelter' | 'helicopter';
    available: boolean;
    capacity: number;
    currentCapacity: number;
    location: string;
}

export interface SocialFeed {
    id: string;
    platform: 'X' | 'Emergency Line';
    content: string;
    timestamp: string;
    type: DisasterType;
    urgency: number;
    lat?: number;
    lng?: number;
}

// Chennai disaster locations for simulation
export const CHENNAI_LOCATIONS = [
    { name: 'Marina Beach', lat: 13.0604, lng: 80.2828 },
    { name: 'Adyar', lat: 13.0067, lng: 80.2572 },
    { name: 'Thiruvanmiyur', lat: 12.9830, lng: 80.2590 },
    { name: 'Velachery', lat: 12.9784, lng: 80.2209 },
    { name: 'T. Nagar', lat: 13.0418, lng: 80.2341 },
    { name: 'Perambur', lat: 13.1160, lng: 80.2366 },
    { name: 'Tambaram', lat: 12.9249, lng: 80.1000 },
    { name: 'Porur', lat: 13.0367, lng: 80.1575 },
    { name: 'Sholinganallur', lat: 12.9010, lng: 80.2279 },
    { name: 'Manali', lat: 13.1673, lng: 80.2688 },
];
