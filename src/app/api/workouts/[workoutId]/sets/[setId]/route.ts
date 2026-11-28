import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

type Context = {
  params: Promise<{ workoutId: string; setId: string }>;
};

/////////////////////////////////////
//Adjust a logged set's weight by a positive or negative amount.
export async function PATCH(request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  //Get the workout and set IDs from the URL parameters.
  const { workoutId, setId } = await params;
  const workout = await prisma.workout.findFirst({
    where: { id: workoutId, userId: user.id },
    select: { id: true, completedAt: true },
  });

  //If the workout is not found or is already completed, return an error.
  if (!workout) {
    return NextResponse.json({ error: "Workout not found" }, { status: 404 });
  }
  if (workout.completedAt) {
    return NextResponse.json(
      { error: "Workout is already completed." },
      { status: 400 },
    );
  }


//Read the request body and validate the adjustment value.
  const body: unknown = await request.json().catch(() => null);
  if (
    !body ||
    typeof body !== "object" ||
    !("adjustment" in body) ||
    typeof body.adjustment !== "number" ||
    !Number.isFinite(body.adjustment) ||
    body.adjustment === 0
  ) {
    return NextResponse.json(
      { error: "Adjustment must be a non-zero number." },
      { status: 400 },
    );
  }

  //Find the set to adjust.
  const set = await prisma.workoutSet.findFirst({
    where: { id: setId, workoutId: workout.id },
  });


  //If no set is found, or if the set has no weight recorded, return an error.
  if (!set) {
    return NextResponse.json({ error: "Set not found" }, { status: 404 });
  }
  if (set.weight === null) {
    return NextResponse.json(
      { error: "Cannot adjust the weight of a set with no weight recorded." },
      { status: 400 },
    );
  }

//Calculate the new weight and ensure it is within a reasonable range (0 to 5000).  
  const adjustedWeight = Math.round((set.weight + body.adjustment) * 100) / 100;
  if (adjustedWeight < 0 || adjustedWeight > 5000) {
    return NextResponse.json(
      { error: "Adjusted weight must be between 0 and 5000." },
      { status: 400 },
    );
  }

  //Update the set with the new weight.
  const updatedSet = await prisma.workoutSet.update({
    where: { id: set.id },
    data: { weight: adjustedWeight },
  });


  return NextResponse.json({ set: updatedSet });
}
