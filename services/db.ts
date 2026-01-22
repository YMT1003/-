
import { UserAccount, Athlete, Coach, HonorRecord, UserRole, Facility, PerformanceRecord } from '../types';

const STORAGE_KEYS = {
  USERS: 'sports_mgmt_users',
  ATHLETES: 'sports_mgmt_athletes',
  COACHES: 'sports_mgmt_coaches',
  HONORS: 'sports_mgmt_honors',
  FACILITIES: 'sports_mgmt_facilities',
  PERFORMANCE: 'sports_mgmt_performance'
};

const DEFAULT_USERS: UserAccount[] = [
  { id: '1', username: 'admin', password: '123', name: '系统管理员', role: 'admin', createdAt: '2024-01-01' },
];

class DatabaseService {
  private delay(ms: number = 300) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  init() {
    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEFAULT_USERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.COACHES)) {
      localStorage.setItem(STORAGE_KEYS.COACHES, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.FACILITIES)) {
      localStorage.setItem(STORAGE_KEYS.FACILITIES, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.HONORS)) {
        localStorage.setItem(STORAGE_KEYS.HONORS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ATHLETES)) {
      localStorage.setItem(STORAGE_KEYS.ATHLETES, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.PERFORMANCE)) {
      localStorage.setItem(STORAGE_KEYS.PERFORMANCE, JSON.stringify([]));
    }
  }

  // --- Internal Sync Logic ---
  private async recalculateHonorsCounts() {
    const dataH = localStorage.getItem(STORAGE_KEYS.HONORS);
    const dataA = localStorage.getItem(STORAGE_KEYS.ATHLETES);
    const dataC = localStorage.getItem(STORAGE_KEYS.COACHES);
    
    const honors: HonorRecord[] = dataH ? JSON.parse(dataH) : [];
    const athletes: Athlete[] = dataA ? JSON.parse(dataA) : [];
    const coaches: Coach[] = dataC ? JSON.parse(dataC) : [];

    // Update Athletes totalHonors
    const updatedAthletes = athletes.map(a => ({
      ...a,
      totalHonors: honors.filter(h => h.participants.includes(a.name)).length
    }));

    // Update Coaches totalHonors
    const updatedCoaches = coaches.map(c => ({
      ...c,
      totalHonors: honors.filter(h => Array.isArray(h.coach) ? h.coach.includes(c.name) : (h.coach as any).includes(c.name)).length
    }));

    localStorage.setItem(STORAGE_KEYS.ATHLETES, JSON.stringify(updatedAthletes));
    localStorage.setItem(STORAGE_KEYS.COACHES, JSON.stringify(updatedCoaches));
  }

  // --- User Methods ---
  async getUsers(): Promise<UserAccount[]> {
    await this.delay();
    const data = localStorage.getItem(STORAGE_KEYS.USERS);
    return data ? JSON.parse(data) : [];
  }

  async saveUser(user: UserAccount): Promise<void> {
    await this.delay();
    const users = await this.getUsers();
    const exists = users.findIndex(u => u.id === user.id);
    if (exists > -1) users[exists] = user;
    else users.push(user);
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }

  async deleteUser(id: string): Promise<void> {
    await this.delay();
    const users = await this.getUsers();
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users.filter(u => u.id !== id)));
  }

  async verifyUser(username: string, password: string): Promise<UserAccount | null> {
    await this.delay(500);
    const users = await this.getUsers();
    return users.find(u => u.username === username && u.password === password) || null;
  }

  // --- Athlete Methods ---
  async getAthletes(): Promise<Athlete[]> {
    await this.delay();
    const data = localStorage.getItem(STORAGE_KEYS.ATHLETES);
    return data ? JSON.parse(data) : [];
  }

  async saveAthlete(athlete: Athlete): Promise<void> {
    await this.delay();
    const athletes = await this.getAthletes();
    const index = athletes.findIndex(a => a.id === athlete.id);
    if (index > -1) athletes[index] = athlete;
    else athletes.unshift(athlete);
    localStorage.setItem(STORAGE_KEYS.ATHLETES, JSON.stringify(athletes));
  }

  async deleteAthlete(id: string): Promise<void> {
    await this.delay();
    const athletes = await this.getAthletes();
    localStorage.setItem(STORAGE_KEYS.ATHLETES, JSON.stringify(athletes.filter(a => a.id !== id)));
  }

  // --- Coach Methods ---
  async getCoaches(): Promise<Coach[]> {
    await this.delay();
    const data = localStorage.getItem(STORAGE_KEYS.COACHES);
    return data ? JSON.parse(data) : [];
  }

  async saveCoach(coach: Coach): Promise<void> {
    await this.delay();
    const coaches = await this.getCoaches();
    const index = coaches.findIndex(c => c.id === coach.id);
    if (index > -1) coaches[index] = coach;
    else coaches.unshift(coach);
    localStorage.setItem(STORAGE_KEYS.COACHES, JSON.stringify(coaches));
  }

  async deleteCoach(id: string): Promise<void> {
    await this.delay();
    const coaches = await this.getCoaches();
    localStorage.setItem(STORAGE_KEYS.COACHES, JSON.stringify(coaches.filter(c => c.id !== id)));
  }

  // --- Honor Methods ---
  async getHonors(): Promise<HonorRecord[]> {
    await this.delay();
    const data = localStorage.getItem(STORAGE_KEYS.HONORS);
    return data ? JSON.parse(data) : [];
  }

  async saveHonor(honor: HonorRecord): Promise<void> {
    await this.delay();
    const honors = await this.getHonors();
    const index = honors.findIndex(h => h.id === honor.id);
    if (index > -1) honors[index] = honor;
    else honors.unshift(honor);
    localStorage.setItem(STORAGE_KEYS.HONORS, JSON.stringify(honors));
    
    // Trigger Sync
    await this.recalculateHonorsCounts();
  }

  async deleteHonor(id: string): Promise<void> {
    await this.delay();
    const honors = await this.getHonors();
    localStorage.setItem(STORAGE_KEYS.HONORS, JSON.stringify(honors.filter(h => h.id !== id)));
    
    // Trigger Sync
    await this.recalculateHonorsCounts();
  }

  // --- Facility Methods ---
  async getFacilities(): Promise<Facility[]> {
    await this.delay();
    const data = localStorage.getItem(STORAGE_KEYS.FACILITIES);
    return data ? JSON.parse(data) : [];
  }

  async saveFacility(facility: Facility): Promise<void> {
    await this.delay();
    const facilities = await this.getFacilities();
    const index = facilities.findIndex(f => f.id === facility.id);
    if (index > -1) facilities[index] = facility;
    else facilities.push(facility);
    localStorage.setItem(STORAGE_KEYS.FACILITIES, JSON.stringify(facilities));
  }

  async deleteFacility(id: number): Promise<void> {
    await this.delay();
    const facilities = await this.getFacilities();
    localStorage.setItem(STORAGE_KEYS.FACILITIES, JSON.stringify(facilities.filter(f => f.id !== id)));
  }

  // --- Performance Methods ---
  async getPerformanceRecords(athleteId?: string): Promise<PerformanceRecord[]> {
    await this.delay();
    const data = localStorage.getItem(STORAGE_KEYS.PERFORMANCE);
    const records: PerformanceRecord[] = data ? JSON.parse(data) : [];
    return athleteId ? records.filter(r => r.athleteId === athleteId) : records;
  }

  async savePerformanceRecord(record: PerformanceRecord): Promise<void> {
    await this.delay();
    const records = await this.getPerformanceRecords();
    const index = records.findIndex(r => r.id === record.id);
    if (index > -1) records[index] = record;
    else records.push(record);
    localStorage.setItem(STORAGE_KEYS.PERFORMANCE, JSON.stringify(records));
  }

  async deletePerformanceRecord(id: string): Promise<void> {
    await this.delay();
    const records = await this.getPerformanceRecords();
    localStorage.setItem(STORAGE_KEYS.PERFORMANCE, JSON.stringify(records.filter(r => r.id !== id)));
  }
}

export const DB = new DatabaseService();
DB.init();
