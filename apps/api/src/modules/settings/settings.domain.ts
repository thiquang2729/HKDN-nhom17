export interface FloorRecordInput {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface RoomFloorCountInput {
  floor: number;
  operationalStatus: string;
}

export interface FloorDto {
  id: string;
  name: string;
  sortOrder: number;
  roomCount: number;
  createdAt: string;
  updatedAt: string;
}

export function defaultFloorName(floorNumber: number): string {
  if (floorNumber === 0) return 'Tầng trệt';
  if (floorNumber < 0) return `Tầng hầm ${Math.abs(floorNumber)}`;
  return `Tầng ${floorNumber}`;
}

export function computeMissingFloorNumbers(
  existingSortOrders: readonly number[],
  rooms: readonly RoomFloorCountInput[],
): number[] {
  const existingSet = new Set(existingSortOrders);
  const missing = new Set<number>();

  for (const room of rooms) {
    if (room.operationalStatus === 'inactive') continue;
    if (!existingSet.has(room.floor)) {
      missing.add(room.floor);
    }
  }

  return Array.from(missing).sort((a, b) => a - b);
}

export function countRoomsByFloor(
  rooms: readonly RoomFloorCountInput[],
): Map<number, number> {
  const counts = new Map<number, number>();
  for (const room of rooms) {
    if (room.operationalStatus === 'inactive') continue;
    counts.set(room.floor, (counts.get(room.floor) ?? 0) + 1);
  }
  return counts;
}

export function buildFloorDtos(
  floors: readonly FloorRecordInput[],
  rooms: readonly RoomFloorCountInput[],
): FloorDto[] {
  const counts = countRoomsByFloor(rooms);
  return [...floors]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((floor) => ({
      id: floor.id,
      name: floor.name,
      sortOrder: floor.sortOrder,
      roomCount: counts.get(floor.sortOrder) ?? 0,
      createdAt: floor.createdAt.toISOString(),
      updatedAt: floor.updatedAt.toISOString(),
    }));
}

export function validateFloorDeletion(roomCount: number): string | null {
  if (roomCount > 0) {
    return `Không thể xóa tầng vì đang có ${roomCount} phòng thuộc tầng này.`;
  }
  return null;
}

export function validateFloorSortOrderChange(
  currentSortOrder: number,
  nextSortOrder: number,
  roomCount: number,
): string | null {
  if (currentSortOrder !== nextSortOrder && roomCount > 0) {
    return `Không thể đổi thứ tự tầng khi đang có ${roomCount} phòng gắn trên tầng này.`;
  }
  return null;
}
