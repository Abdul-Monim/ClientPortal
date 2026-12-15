import { NextResponse, type NextRequest } from "next/server";
import { formatCurrencyCents } from "@/domain/money";
import { isDevTestModeEnabled } from "@/infrastructure/config/env";
import { sendTransactionalEmail } from "@/infrastructure/notifications/email";
import { getPortalRepository } from "@/infrastructure/repositories";
import {
  getAuthenticatedFreelancer,
  getVerifiedClientPortalSession,
} from "@/services/auth";
import { verifyBundleOwner } from "@/services/ownership";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: invoiceId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const projectId = typeof body?.projectId === "string" ? body.projectId : "";

    if (!projectId) {
      return NextResponse.json({ error: "Project reference is required." }, { status: 400 });
    }

    const repo = getPortalRepository();
    const bundle = await repo.getProjectBundleById(projectId);
    if (!bundle) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    const [clientSession, freelancer] = await Promise.all([
      getVerifiedClientPortalSession(bundle.project.id, bundle.project.passcodeVersion),
      getAuthenticatedFreelancer(),
    ]);
    const isOwner = verifyBundleOwner(bundle, freelancer);

    if (!clientSession && !isOwner) {
      return NextResponse.json(
        { error: "Please unlock this client portal before paying an invoice." },
        { status: freelancer ? 403 : 401 }
      );
    }

    const invoice = bundle.invoices.find((i) => i.id === invoiceId);
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found for this project." }, { status: 404 });
    }

    if (invoice.status === "paid") {
      return NextResponse.json(
        { ok: true, message: "This invoice is already settled.", invoice },
        { status: 200 }
      );
    }

    // If Stripe hosted URL is present, always direct settlement through Stripe checkout
    if (invoice.stripeHostedUrl) {
      return NextResponse.json({
        ok: true,
        checkoutUrl: invoice.stripeHostedUrl,
        message: "Redirecting to Stripe hosted invoice checkout.",
      });
    }

    // Without Stripe webhook settlement, direct client click is restricted to studio owner or dev testing mode
    if (!isOwner && !isDevTestModeEnabled()) {
      return NextResponse.json(
        {
          error:
            "Online card checkout is not enabled for this invoice. Please remit bank wire and ask your studio to confirm settlement.",
        },
        { status: 400 }
      );
    }

    // Process payment settlement
    const paymentMethodNote = typeof body?.paymentMethod === "string" && body.paymentMethod.trim()
      ? body.paymentMethod.trim()
      : "Card / Instant Settlement via Client Portal";

    const updated = await repo.updateInvoiceStatus(invoiceId, "paid", {
      paymentMethodNote,
    });

    const formattedAmount = formatCurrencyCents(updated.totalCents, updated.currency);
    if (bundle.studio.contactEmail) {
      await sendTransactionalEmail({
        to: bundle.studio.contactEmail,
        subject: `[Paid] Invoice ${updated.invoiceNumber} (${formattedAmount})`,
        text: `${bundle.project.clientCompany} settled invoice ${updated.invoiceNumber} (${updated.title}) for ${formattedAmount} via ${paymentMethodNote}.`,
      }).catch(() => null);
    }

    return NextResponse.json({
      ok: true,
      message: `Invoice ${invoice.invoiceNumber} has been successfully settled!`,
      invoice: updated,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to process invoice payment." },
      { status: 500 }
    );
  }
}
