import type { ReactNode } from "react";
import { Chip } from "@mui/material";
import StorefrontOutlined from "@mui/icons-material/StorefrontOutlined";
import { FinanceSummary } from "../shared/FinanceSummary";
import { useAuthText } from "../auth/text";

export function ShopToolbar({
  shop,
  title,
  count,
  children,
}: {
  shop: string;
  title: string;
  count?: number;
  children?: ReactNode;
}) {
  const t = useAuthText();
  return (
    <FinanceSummary
      label={t("workingShop")}
      name={shop}
      icon={<StorefrontOutlined />}
      details={
        <Chip
          variant="outlined"
          size="small"
          sx={{ mt: 0.75 }}
          label={count === undefined ? title : title + " · " + count}
        />
      }
      action={children}
    />
  );
}
