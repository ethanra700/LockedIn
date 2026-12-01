CREATE TABLE "RestDayPass" (
    "userId" TEXT NOT NULL,
    "day" DATE NOT NULL,

    CONSTRAINT "RestDayPass_pkey" PRIMARY KEY ("userId", "day"),
    CONSTRAINT "RestDayPass_userId_fkey" FOREIGN KEY ("userId")
        REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "RestDayPass" ENABLE ROW LEVEL SECURITY;
