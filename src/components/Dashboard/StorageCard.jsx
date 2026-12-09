import PropTypes from 'prop-types';
import { AllowanceDetail } from '../Usage/Allowance';

/** Cloud storage, shown with the same allowance display as the AI limits. */
const StorageCard = ({ allowance }) => (
  <section aria-labelledby="storage-title" className="flex h-full flex-col rounded-2xl bg-card p-6 ring-1 ring-foreground/10">
    <h2 id="storage-title" className="text-sm font-semibold">Storage</h2>
    <p className="mt-0.5 text-xs text-muted-foreground">Cloud space for your exported PDFs</p>
    <div className="flex flex-1 flex-col justify-center pt-6">
      <AllowanceDetail label="Space for PDFs" allowance={allowance} />
    </div>
  </section>
);

StorageCard.propTypes = { allowance: PropTypes.object.isRequired };

export default StorageCard;
