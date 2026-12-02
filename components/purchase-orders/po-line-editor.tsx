"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type LineDraft = {
  key: string;
  material: string;
  partNumber: string;
  description: string;
  quantityOrdered: string;
  uom: string;
  unitPrice: string;
};

function emptyLine(): LineDraft {
  return {
    key: crypto.randomUUID(),
    material: "",
    partNumber: "",
    description: "",
    quantityOrdered: "1",
    uom: "pcs",
    unitPrice: "",
  };
}

export function PoLineEditor() {
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label>Line items</Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setLines((current) => [...current, emptyLine()])}
        >
          Add line
        </Button>
      </div>
      <div className="space-y-3">
        {lines.map((line, index) => (
          <div
            key={line.key}
            className="grid gap-2 rounded-md border border-outline-variant p-3 sm:grid-cols-6"
          >
            <div className="space-y-1 sm:col-span-2">
              <span className="text-label-sm text-muted-foreground">Material</span>
              <Input
                name="lineMaterial"
                value={line.material}
                onChange={(event) => {
                  const value = event.target.value;
                  setLines((current) =>
                    current.map((item, i) =>
                      i === index ? { ...item, material: value } : item,
                    ),
                  );
                }}
                required
              />
            </div>
            <div className="space-y-1">
              <span className="text-label-sm text-muted-foreground">Part #</span>
              <Input
                name="linePartNumber"
                value={line.partNumber}
                onChange={(event) => {
                  const value = event.target.value;
                  setLines((current) =>
                    current.map((item, i) =>
                      i === index ? { ...item, partNumber: value } : item,
                    ),
                  );
                }}
              />
            </div>
            <div className="space-y-1">
              <span className="text-label-sm text-muted-foreground">Qty</span>
              <Input
                name="lineQuantity"
                type="number"
                min="0.001"
                step="any"
                value={line.quantityOrdered}
                onChange={(event) => {
                  const value = event.target.value;
                  setLines((current) =>
                    current.map((item, i) =>
                      i === index ? { ...item, quantityOrdered: value } : item,
                    ),
                  );
                }}
                required
              />
            </div>
            <div className="space-y-1">
              <span className="text-label-sm text-muted-foreground">UoM</span>
              <Input
                name="lineUom"
                value={line.uom}
                onChange={(event) => {
                  const value = event.target.value;
                  setLines((current) =>
                    current.map((item, i) =>
                      i === index ? { ...item, uom: value } : item,
                    ),
                  );
                }}
              />
            </div>
            <div className="space-y-1">
              <span className="text-label-sm text-muted-foreground">Unit price</span>
              <div className="flex gap-2">
                <Input
                  name="lineUnitPrice"
                  type="number"
                  min="0"
                  step="any"
                  value={line.unitPrice}
                  onChange={(event) => {
                    const value = event.target.value;
                    setLines((current) =>
                      current.map((item, i) =>
                        i === index ? { ...item, unitPrice: value } : item,
                      ),
                    );
                  }}
                />
                {lines.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setLines((current) => current.filter((_, i) => i !== index))
                    }
                  >
                    Remove
                  </Button>
                ) : null}
              </div>
            </div>
            <div className="space-y-1 sm:col-span-6">
              <span className="text-label-sm text-muted-foreground">Description</span>
              <Input
                name="lineDescription"
                value={line.description}
                onChange={(event) => {
                  const value = event.target.value;
                  setLines((current) =>
                    current.map((item, i) =>
                      i === index ? { ...item, description: value } : item,
                    ),
                  );
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
