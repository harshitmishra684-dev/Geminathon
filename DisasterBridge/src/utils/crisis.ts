import { CrisisReport, Resource, SocialFeed, DisasterType } from '../types';

// Weights for severity formula
const W1 = 0.30; // Urgency
const W2 = 0.25; // People Count
const W3 = 0.15; // External Risk (weather)
const W4 = 0.15; // Report Density
const W5 = 0.15; // Confidence Score

export function calculateSeverityScore(
    urgency: number,        // 1–10
    peopleCount: number,    // 0–100+
    externalRisk: number,   // 0–10
    reportDensity: number,  // 0–20
    confidenceScore: number // 0–100
): number {
    const normUrgency = Math.min(urgency / 10, 1);
    const normPeople = Math.min(peopleCount / 100, 1);
    const normExtRisk = Math.min(externalRisk / 10, 1);
    const normDensity = Math.min(reportDensity / 20, 1);
    const normConfidence = Math.min(confidenceScore / 100, 1);

    const raw =
        W1 * normUrgency +
        W2 * normPeople +
        W3 * normExtRisk +
        W4 * normDensity +
        W5 * normConfidence;

    return Math.round(raw * 100);
}

export function detectInjury(text: string): boolean {
    const keywords = ['injur', 'wound', 'blood', 'medic', 'hospital', 'ambulance', 'hurt', 'broken', 'pain', 'dead', 'death', 'casualt'];
    const lower = text.toLowerCase();
    return keywords.some(k => lower.includes(k));
}

export function getSeverityColor(score: number): string {
    if (score >= 75) return '#ff1f1f';
    if (score >= 50) return '#ff6b00';
    if (score >= 25) return '#ffd600';
    return '#00c853';
}

export function getSeverityLabel(score: number): string {
    if (score >= 75) return 'CRITICAL';
    if (score >= 50) return 'HIGH';
    if (score >= 25) return 'MEDIUM';
    return 'LOW';
}

export function autoAssignResource(report: CrisisReport, resources: Resource[]): string {
    const suggestions: string[] = [];

    // Rule 1: Flood + >20 people → boat
    if (report.type === 'Flood' && report.people_count > 20) {
        const boat = resources.find(r => r.type === 'boat' && r.available);
        if (boat) suggestions.push(`Rescue Boat: ${boat.name}`);
    }

    // Rule 2: Injury keyword → medical unit
    if (report.injury_detected) {
        const ambulance = resources.find(r => r.type === 'ambulance' && r.available);
        if (ambulance) suggestions.push(`Ambulance: ${ambulance.name}`);
    }

    // Rule 3: Shelter if needed
    const shelter = resources.find(r => r.type === 'shelter' && r.available && r.currentCapacity < r.capacity);
    if (shelter) suggestions.push(`Shelter: ${shelter.name}`);
    else {
        // Redirect to nearest
        suggestions.push('Redirect to nearest available shelter');
    }

    // Tsunami/Earthquake → helicopter
    if (report.type === 'Tsunami' || report.type === 'Earthquake') {
        const heli = resources.find(r => r.type === 'helicopter' && r.available);
        if (heli) suggestions.push(`Helicopter: ${heli.name}`);
    }

    return suggestions.join(' | ') || 'Standard Response Team';
}

// Simulated social media feeds
export const MOCK_SOCIAL_FEEDS: SocialFeed[] = [
    {
        id: 'x-1',
        platform: 'X',
        content: '🚨 Heavy flooding near Marina Beach! Cars submerged, people trapped on rooftops! #ChennaiFloods',
        timestamp: new Date(Date.now() - 5 * 60000).toISOString(),
        type: 'Flood',
        urgency: 9,
        lat: 13.0604,
        lng: 80.2828,
    },
    {
        id: 'x-2',
        platform: 'X',
        content: 'Ground shaking felt in Adyar! Buildings cracked. Everyone evacuate immediately #Earthquake #Chennai',
        timestamp: new Date(Date.now() - 12 * 60000).toISOString(),
        type: 'Earthquake',
        urgency: 8,
        lat: 13.0067,
        lng: 80.2572,
    },
    {
        id: 'call-1',
        platform: 'Emergency Line',
        content: 'Caller: Tsunami warning near Thiruvanmiyur coast. 50+ people on beach, waves very high.',
        timestamp: new Date(Date.now() - 3 * 60000).toISOString(),
        type: 'Tsunami',
        urgency: 10,
        lat: 12.9830,
        lng: 80.2590,
    },
    {
        id: 'call-2',
        platform: 'Emergency Line',
        content: 'Caller from Velachery: "We are stuck in our house. Water is 4 feet high. Need rescue boat. 8 people including 2 elderly."',
        timestamp: new Date(Date.now() - 8 * 60000).toISOString(),
        type: 'Flood',
        urgency: 8,
        lat: 12.9784,
        lng: 80.2209,
    },
    {
        id: 'x-3',
        platform: 'X',
        content: 'Porur lake overflowing! Entire street submerged. Many families stuck. Injured people need ambulance! #ChennaiRains',
        timestamp: new Date(Date.now() - 20 * 60000).toISOString(),
        type: 'Flood',
        urgency: 7,
        lat: 13.0367,
        lng: 80.1575,
    },
];

// Simulated resources
export const MOCK_RESOURCES: Resource[] = [
    { id: 'r1', name: 'Rescue Boat Alpha', type: 'boat', available: true, capacity: 20, currentCapacity: 0, location: 'Marina Base' },
    { id: 'r2', name: 'Rescue Boat Beta', type: 'boat', available: true, capacity: 15, currentCapacity: 0, location: 'Adyar Station' },
    { id: 'r3', name: 'Ambulance Unit 1', type: 'ambulance', available: true, capacity: 4, currentCapacity: 0, location: 'Government Hospital' },
    { id: 'r4', name: 'Ambulance Unit 2', type: 'ambulance', available: true, capacity: 4, currentCapacity: 0, location: 'Royapettah Hospital' },
    { id: 'r5', name: 'NDRF Helicopter', type: 'helicopter', available: true, capacity: 8, currentCapacity: 0, location: 'Chennai Airport' },
    { id: 'r6', name: 'Shelter Zone A', type: 'shelter', available: true, capacity: 200, currentCapacity: 145, location: 'Anna Nagar Stadium' },
    { id: 'r7', name: 'Shelter Zone B', type: 'shelter', available: true, capacity: 150, currentCapacity: 150, location: 'Nehru Park' },
    { id: 'r8', name: 'Rescue Boat Gamma', type: 'boat', available: false, capacity: 25, currentCapacity: 25, location: 'Tambaram Lake' },
];

export const DISASTER_ICONS: Record<DisasterType, string> = {
    Earthquake: '🌍',
    Flood: '🌊',
    Tsunami: '🌊',
    Fire: '🔥',
    Other: '⚠️',
};

// Pool of X-sourced crisis scenarios for auto-generation
const X_CRISIS_POOL: Array<{
    type: DisasterType;
    region: string;
    lat: number;
    lng: number;
    details: string;
    people_count: number;
    urgency: number;
    external_risk: number;
    report_density: number;
    confidence_score: number;
}> = [
        {
            type: 'Flood',
            region: 'Perambur',
            lat: 13.1160,
            lng: 80.2366,
            details: '🚨 [X Report] Perambur underpass completely submerged! 30+ vehicles trapped, people climbing onto rooftops. #ChennaiFloods #SOS',
            people_count: 35,
            urgency: 8,
            external_risk: 7,
            report_density: 9,
            confidence_score: 82,
        },
        {
            type: 'Earthquake',
            region: 'Tambaram',
            lat: 12.9249,
            lng: 80.1000,
            details: '🌍 [X Report] Tremors felt in Tambaram — magnitude 4.2! Old building walls collapsed on residential street. People trapped inside rubble. #Earthquake',
            people_count: 20,
            urgency: 9,
            external_risk: 5,
            report_density: 7,
            confidence_score: 88,
        },
        {
            type: 'Flood',
            region: 'Sholinganallur',
            lat: 12.9010,
            lng: 80.2279,
            details: '🌊 [X Report] Buckingham Canal overflowing near Sholinganallur IT corridor! Entire basement parking submerged, 50 employees stranded. Help needed NOW.',
            people_count: 50,
            urgency: 7,
            external_risk: 8,
            report_density: 11,
            confidence_score: 90,
        },
        {
            type: 'Fire',
            region: 'T. Nagar',
            lat: 13.0418,
            lng: 80.2341,
            details: '🔥 [X Report] Massive fire broke out in T. Nagar textile market! Thick smoke everywhere, fire spreading to adjacent buildings. Multiple people injured.',
            people_count: 25,
            urgency: 10,
            external_risk: 4,
            report_density: 14,
            confidence_score: 95,
        },
        {
            type: 'Tsunami',
            region: 'Manali',
            lat: 13.1673,
            lng: 80.2688,
            details: '🌊 [X Report] Tsunami alert! Unusual wave surges spotted near Manali coast. Fishermen stranded at sea, coastal residents told to evacuate immediately! #Tsunami',
            people_count: 80,
            urgency: 10,
            external_risk: 10,
            report_density: 16,
            confidence_score: 91,
        },
        {
            type: 'Flood',
            region: 'Porur',
            lat: 13.0367,
            lng: 80.1575,
            details: '🌊 [X Report] Porur lake bund breached! Water gushing into residential areas. 40+ families need immediate evacuation. Kids and elderly at risk! #ChennaiRains',
            people_count: 40,
            urgency: 9,
            external_risk: 9,
            report_density: 10,
            confidence_score: 87,
        },
        {
            type: 'Earthquake',
            region: 'Velachery',
            lat: 12.9784,
            lng: 80.2209,
            details: '🌍 [X Report] Strong aftershock in Velachery! Three-storey building cracked and partially collapsed. Families stuck on upper floors calling for help.',
            people_count: 15,
            urgency: 8,
            external_risk: 3,
            report_density: 6,
            confidence_score: 84,
        },
        {
            type: 'Fire',
            region: 'Adyar',
            lat: 13.0067,
            lng: 80.2572,
            details: '🔥 [X Report] Chemical warehouse fire in Adyar industrial area! Toxic fumes spreading. Several workers unaccounted for. Residents within 1km advised to evacuate.',
            people_count: 18,
            urgency: 9,
            external_risk: 6,
            report_density: 8,
            confidence_score: 89,
        },
        {
            type: 'Flood',
            region: 'Marina Beach',
            lat: 13.0604,
            lng: 80.2828,
            details: '🌊 [X Report] Storm surge hitting Marina Beach! Waves crossing the promenade road. 60 fishermen unable to return to shore. Rescue boats urgently needed! #SOS',
            people_count: 60,
            urgency: 9,
            external_risk: 10,
            report_density: 15,
            confidence_score: 93,
        },
        {
            type: 'Other',
            region: 'Thiruvanmiyur',
            lat: 12.9830,
            lng: 80.2590,
            details: '⚠️ [X Report] Gas pipeline burst near Thiruvanmiyur subway! Strong smell of gas, residents evacuating. Risk of explosion very high. Fire brigade called.',
            people_count: 30,
            urgency: 8,
            external_risk: 7,
            report_density: 10,
            confidence_score: 86,
        },
    ];

let xCrisisCounter = 0;

/**
 * Generate a new crisis report sourced from X (simulated).
 * Cycles through the pool sequentially so every dispatch triggers a unique new event.
 */
export function generateXCrisis(): Omit<CrisisReport, 'id' | 'created_at'> {
    const template = X_CRISIS_POOL[xCrisisCounter % X_CRISIS_POOL.length];
    xCrisisCounter++;

    const severity_score = calculateSeverityScore(
        template.urgency,
        template.people_count,
        template.external_risk,
        template.report_density,
        template.confidence_score,
    );

    const { lat, lng, ...rest } = template;

    return {
        ...rest,
        latitude: lat,
        longitude: lng,
        injury_detected: detectInjury(template.details),
        severity_score,
        status: 'Pending',
        assigned_resource: null,
    };
}
