import * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import {
  type ApiFloorItem,
  createFloorApi,
  updateFloorApi,
} from '@/features/admin/lib/settings-api';

export interface FloorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  floors: readonly ApiFloorItem[];
  editingFloor?: ApiFloorItem | null;
  onSaved?: (floor: ApiFloorItem, message: string) => void;
}

export function FloorDialog({
  open,
  onOpenChange,
  floors,
  editingFloor = null,
  onSaved,
}: FloorDialogProps) {
  const isEditMode = editingFloor !== null;

  const [name, setName] = React.useState('');
  const [sortOrderText, setSortOrderText] = React.useState('1');
  const [roomCountText, setRoomCountText] = React.useState('10');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    setRoomCountText('10');

    if (editingFloor) {
      setName(editingFloor.name);
      setSortOrderText(String(editingFloor.sortOrder));
      setRoomCountText(String(editingFloor.roomCount));
      return;
    }

    const maxSortOrder = floors.reduce(
      (max, floor) => Math.max(max, floor.sortOrder),
      0,
    );
    const nextOrder = maxSortOrder + 1;
    setName(`Tầng ${nextOrder}`);
    setSortOrderText(String(nextOrder));
  }, [open, editingFloor, floors]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;
    setFormError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Vui lòng nhập tên tầng.');
      return;
    }

    const parsedOrder = Number.parseInt(sortOrderText.trim(), 10);
    if (!Number.isSafeInteger(parsedOrder) || parsedOrder < -5 || parsedOrder > 100) {
      setFormError('Thứ tự hiển thị phải là số nguyên từ -5 đến 100.');
      return;
    }

    const roomCount = Number(roomCountText);
    if (roomCountText.trim() === '' || !Number.isInteger(roomCount) || roomCount < (isEditMode ? 0 : 1) || roomCount > 100 || (!isEditMode && parsedOrder < 0)) {
      setFormError(isEditMode ? 'Số phòng phải từ 0 đến 100.' : 'Tầng từ 0 đến 100 và số phòng từ 1 đến 100.');
      return;
    }

    setIsSaving(true);
    try {
      const saved = isEditMode
        ? await updateFloorApi(editingFloor.id, { roomCount })
        : await createFloorApi({ name: trimmedName, sortOrder: parsedOrder, roomCount });

      const message = isEditMode
        ? `Đã cập nhật tầng "${saved.name}".`
        : `Đã thêm tầng "${saved.name}".`;

      onSaved?.(saved, message);
      onOpenChange(false);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Không lưu được thông tin tầng.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isSaving) return;
        onOpenChange(nextOpen);
      }}
      className="max-w-md"
    >
      <DialogHeader>
        <DialogTitle>{isEditMode ? 'Chỉnh sửa phòng' : 'Thêm tầng và phòng'}</DialogTitle>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldSet>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="floor-name">Tên tầng</FieldLabel>
              <Input
                id="floor-name"
                value={name}
                readOnly={isEditMode}
                onChange={(event) => setName(event.target.value)}
                placeholder="Tầng 4 hoặc Tầng trệt"
                maxLength={80}
                required
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="floor-sort-order">Thứ tự tầng</FieldLabel>
              <Input
                id="floor-sort-order"
                type="number"
                min={-5}
                max={100}
                value={sortOrderText}
                readOnly={isEditMode}
                onChange={(event) => setSortOrderText(event.target.value)}
                required
              />
            </Field>
          </FieldGroup>
          <Field className="mt-4">
            <FieldLabel htmlFor="floor-room-count">Số phòng</FieldLabel>
            <Input id="floor-room-count" type="number" min={isEditMode ? 0 : 1} max={100}
              value={roomCountText} onChange={(event) => setRoomCountText(event.target.value)} required />
          </Field>
        </FieldSet>

        {formError && <FieldError>{formError}</FieldError>}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            isDisabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button type="submit" isDisabled={isSaving}>
            {isSaving && <Spinner data-icon="inline-start" aria-hidden="true" />}
            {isEditMode ? 'Lưu thay đổi' : 'Thêm'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
