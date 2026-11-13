import * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import type { FloorSampleItem } from '@/features/admin/data/sample-portal-data';

export interface FloorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingFloor?: FloorSampleItem | null;
  onSaved?: (floor: FloorSampleItem, message: string) => void;
}

export function FloorDialog({
  open,
  onOpenChange,
  editingFloor = null,
  onSaved,
}: FloorDialogProps) {
  const { floors, createFloor, updateFloor } = useAdminSampleStore();

  const isEditMode = editingFloor !== null;

  const [name, setName] = React.useState('');
  const [sortOrderText, setSortOrderText] = React.useState('1');
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (editingFloor) {
      setName(editingFloor.name);
      setSortOrderText(String(editingFloor.sortOrder));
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

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsedOrder = Number.parseInt(sortOrderText.trim(), 10);
    if (!Number.isSafeInteger(parsedOrder)) {
      setFormError('Thứ tự sắp xếp phải là một số nguyên hợp lệ.');
      return;
    }

    const result = isEditMode
      ? updateFloor(editingFloor.id, { name, sortOrder: parsedOrder })
      : createFloor({ name, sortOrder: parsedOrder });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    const message = isEditMode
      ? `Đã cập nhật tầng "${result.data.name}" (thứ tự ${result.data.sortOrder}).`
      : `Đã thêm tầng "${result.data.name}" (thứ tự ${result.data.sortOrder}).`;

    onSaved?.(result.data, message);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-md">
      <DialogHeader>
        <DialogTitle>{isEditMode ? 'Chỉnh sửa tầng' : 'Thêm tầng mới'}</DialogTitle>
        <DialogDescription>
          Quản lý tầng trong tòa nhà duy nhất (A01 / FR.09.2.1). Thứ tự sắp xếp (sort_order) phải duy nhất.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldSet>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="floor-name">Tên tầng *</FieldLabel>
              <Input
                id="floor-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Tầng 4 hoặc Tầng trệt"
                maxLength={80}
                required
              />
              <FieldDescription>
                Tên hiển thị trong Ma trận phòng và danh sách phòng/tầng.
              </FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor="floor-sort-order">Thứ tự hiển thị (sort_order) *</FieldLabel>
              <Input
                id="floor-sort-order"
                type="number"
                step={1}
                placeholder="1"
                value={sortOrderText}
                onChange={(event) => setSortOrderText(event.target.value)}
                className="tabular-nums"
                required
              />
              <FieldDescription>
                Số nguyên duy nhất dùng để sắp xếp tầng; tầng trệt có thể đặt 0.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </FieldSet>

        {formError && <FieldError>{formError}</FieldError>}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button type="submit">{isEditMode ? 'Lưu thay đổi' : 'Thêm tầng'}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

