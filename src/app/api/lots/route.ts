import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { cropLotCreateSchema } from "@/lib/validation";
import { fail, handleApiError, ok } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim();
    const category = searchParams.get("category");
    const district = searchParams.get("district")?.trim();
    const grade = searchParams.get("grade");
    const status = searchParams.get("status");
    const farmerId = searchParams.get("farmerId");
    const verifiedOnly = searchParams.get("verifiedOnly") === "true";
    const minTrustScore = Number(searchParams.get("minTrustScore") || "0");

    const where: Record<string, unknown> = {
      farmer: {
        isActive: true,
        ...(verifiedOnly ? { verificationStatus: "Verified" } : {}),
        ...(minTrustScore > 0 ? { trustScore: { gte: minTrustScore } } : {}),
      },
    };

    if (farmerId) {
      where.farmerId = farmerId;
    }

    if (status && status !== "ALL") {
      where.status = status;
    } else if (!farmerId && searchParams.get("includeAll") !== "true") {
      where.status = "Available";
    }

    if (category && category !== "ALL") {
      where.category = category;
    }

    if (grade && grade !== "ALL") {
      where.grade = grade;
    }

    if (district && district !== "ALL") {
      where.district = { contains: district, mode: "insensitive" };
    }

    if (search) {
      where.OR = [
        { cropName: { contains: search, mode: "insensitive" } },
        { category: { contains: search, mode: "insensitive" } },
        { district: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { farmer: { name: { contains: search, mode: "insensitive" } } },
      ];
    }

    const lots = await prisma.cropLot.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      include: {
        farmer: {
          select: {
            id: true,
            name: true,
            role: true,
            district: true,
            state: true,
            villageOrCity: true,
            verificationStatus: true,
            kisanId: true,
            farmSizeAcres: true,
            trustScore: true,
            trustVerificationPts: true,
            trustDealsPts: true,
            trustRatingPts: true,
            avgPaymentRating: true,
            avgPickupRating: true,
            avgQualityRating: true,
            completedDealsCount: true,
            reviewsCount: true,
          },
        },
        offers: {
          orderBy: { createdAt: "desc" },
          include: {
            dealer: {
              select: {
                id: true,
                name: true,
                businessName: true,
                district: true,
                state: true,
                verificationStatus: true,
                mandiLicense: true,
                gstNumber: true,
                trustScore: true,
                trustVerificationPts: true,
                trustDealsPts: true,
                trustRatingPts: true,
                avgPaymentRating: true,
                avgPickupRating: true,
                avgQualityRating: true,
                completedDealsCount: true,
                reviewsCount: true,
              },
            },
          },
        },
      },
    });

    return ok({ lots });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return fail("Authentication required.", 401);
    }
    if (session.role !== "FARMER" && session.role !== "ADMIN") {
      return fail("Only Farmers can publish crop lots.", 403);
    }

    const body = await req.json();
    const data = cropLotCreateSchema.parse(body);

    const lot = await prisma.cropLot.create({
      data: {
        farmerId: session.id,
        cropName: data.cropName,
        category: data.category,
        quantity: data.quantity,
        unit: data.unit,
        grade: data.grade,
        harvestDate: new Date(data.harvestDate),
        mandiBenchmarkPrice: data.mandiBenchmarkPrice,
        askingPrice: data.askingPrice,
        district: data.district || session.district,
        description: data.description,
        status: "Available",
      },
      include: {
        farmer: {
          select: {
            id: true,
            name: true,
            district: true,
            state: true,
            verificationStatus: true,
            trustScore: true,
          },
        },
        offers: true,
      },
    });

    return ok({ lot }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
