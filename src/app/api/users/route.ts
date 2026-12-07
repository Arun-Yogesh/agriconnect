import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, ok } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser();
    const { searchParams } = new URL(req.url);
    const role = searchParams.get("role");
    const verificationStatus = searchParams.get("verificationStatus");
    const search = searchParams.get("search")?.trim();
    const includeInactive =
      session?.role === "ADMIN" && searchParams.get("includeInactive") === "true";

    const where: Record<string, unknown> = {};
    if (!includeInactive) {
      where.isActive = true;
    }
    if (role && role !== "ALL") {
      where.role = role;
    }
    if (verificationStatus && verificationStatus !== "ALL") {
      where.verificationStatus = verificationStatus;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { district: { contains: search, mode: "insensitive" } },
        { state: { contains: search, mode: "insensitive" } },
        { businessName: { contains: search, mode: "insensitive" } },
        { kisanId: { contains: search, mode: "insensitive" } },
        { mandiLicense: { contains: search, mode: "insensitive" } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: [{ verificationStatus: "asc" }, { trustScore: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        email: session?.role === "ADMIN",
        role: true,
        phone: session?.role === "ADMIN" ? true : false,
        district: true,
        state: true,
        villageOrCity: true,
        bio: true,
        isActive: true,
        verificationStatus: true,
        kisanId: true,
        farmSizeAcres: true,
        primaryCrops: true,
        mandiLicense: true,
        gstNumber: true,
        businessName: true,
        kycDocRef: true,
        kycNotes: true,
        verifiedAt: true,
        trustScore: true,
        trustVerificationPts: true,
        trustDealsPts: true,
        trustRatingPts: true,
        avgPaymentRating: true,
        avgPickupRating: true,
        avgQualityRating: true,
        completedDealsCount: true,
        reviewsCount: true,
        createdAt: true,
        _count: {
          select: {
            cropLots: true,
            offers: true,
          },
        },
      },
    });

    return ok({ users });
  } catch (err) {
    return handleApiError(err);
  }
}
