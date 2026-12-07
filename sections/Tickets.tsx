import { Text } from "@/components/text";
import { LumaTicketButton } from "@/components/luma-ticket-button";

const Tickets = () => {
  return (
    <section className="w-full flex flex-col items-center gap-4" id="tickets">
      <Text textType="sub_hero" className="text-gradient text-center">
        Thank you, Munich!
      </Text>
      <Text
        as="p"
        textType="paragraph"
        className="max-w-md text-center text-secondary"
      >
        Thanks to everyone who joined us for three days of talks, panels and
        building together. See you next year!
      </Text>
      <LumaTicketButton id="luma-ticket-btn-tickets" />
    </section>
  );
};

export default Tickets;
