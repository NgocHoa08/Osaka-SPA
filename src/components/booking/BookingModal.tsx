import { useUI } from '../../context/UIContext';
import { Modal } from '../ui';
import { BookingForm } from './BookingForm';
import './booking.css';

export function BookingModal() {
  const { bookingOpen, closeBooking, bookingPrefill } = useUI();
  return (
    <Modal open={bookingOpen} onClose={closeBooking} label="Đặt lịch hẹn" size="md">
      <div className="bmodal">
        <p className="script bmodal__script">Bạn sẵn sàng thư giãn?</p>
        <h2 className="display gold-text bmodal__title">Bạn có hẹn với Osaka Spa</h2>
        <p className="bmodal__lead">
          Hãy để Osaka Spa đồng hành cùng bạn trên hành trình chăm sóc và tái tạo năng lượng. Liên hệ ngay để được tư vấn liệu trình phù hợp.
        </p>
        <BookingForm prefill={bookingPrefill} />
      </div>
    </Modal>
  );
}
